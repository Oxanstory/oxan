#!/usr/bin/env python3
"""
Smart-ISA VM with Self-Learning Capabilities
- Adaptive optimization based on execution patterns
- JIT-like optimization for hot paths
- Dynamic mode switching based on data characteristics
- Self-tuning memory management

This file was added to the repository as a proof-of-concept integration of a
self-learning layer on top of the Smart-ISA VM. It expects the base VM
(instruction encodings, Instruction class, OPCODES and mode constants) to be
available in the environment where it's used (import or colocated module).
"""

import numpy as np
from collections import defaultdict, deque
from dataclasses import dataclass, field
from typing import Dict, List, Set, Tuple, Optional, Any
import time
import hashlib
import pickle
import os

# Minimal stubs/aliases in case the repository doesn't expose the VM symbols
# (the real VM should provide Instruction, OPCODES, MODE_* constants and VM)
try:
    from vm import VM, Instruction, OPCODES, MODE_INT8, MODE_INT16, MODE_BF16, MODE_FP32
except Exception:
    # Define minimal placeholders so this file is importable for basic tests.
    class Instruction:
        def __init__(self, raw=0, opcode=0, rd=0, rs1=0, rs2=0, mode=0, imm8=0):
            self.raw = raw
            self.opcode = opcode
            self.rd = rd
            self.rs1 = rs1
            self.rs2 = rs2
            self.mode = mode
            self.imm8 = imm8

    OPCODES = defaultdict(lambda: 0)
    OPCODES.update({
        'ADD': 4, 'MUL': 6, 'LOAD': 1, 'STORE': 2, 'JUMP_IF': 16, 'CONST': 20,
        'RETURN': 18
    })

    MODE_INT8 = 0
    MODE_INT16 = 1
    MODE_BF16 = 5
    MODE_FP32 = 3

    class VM:
        def __init__(self, mem_size=64*1024, lanes=8):
            self.mem = bytearray(mem_size)
            self.pc = 0
            self.R = [0]*16
            self.V = [np.zeros(lanes, dtype=np.int32) for _ in range(32)]
            self.lanes = lanes
            self.program = b''
            self.halted = False
            self.call_stack = []
            self.last_cmp = 0

        def load_program(self, data: bytes):
            self.program = data
            self.pc = 0
            self.halted = False

        def run(self, max_steps=1000):
            return 0


# 64-bit helpers
U64_MASK = (1 << 64) - 1

def u64(x: int) -> int:
    return x & U64_MASK


@dataclass
class ExecutionStats:
    """Statistics for self-learning"""
    call_count: int = 0
    total_time: float = 0.0
    avg_time: float = 0.0
    last_execution: float = 0.0
    operand_values: Dict[str, List[Any]] = field(default_factory=lambda: defaultdict(list))
    mode_usage: Dict[int, int] = field(default_factory=lambda: defaultdict(int))
    branch_predictions: Dict[int, int] = field(default_factory=lambda: defaultdict(int))
    hotness: float = 0.0  # 0-1 scale


@dataclass
class Optimization:
    """Stored optimization pattern"""
    pattern_id: int
    instruction_sequence: List[int]
    replacement: List[int]
    conditions: Dict[str, Any]
    performance_gain: float = 0.0
    times_applied: int = 0


class SelfLearningVM(VM):
    def __init__(self, mem_size=64*1024, lanes=8, enable_learning=True):
        super().__init__(mem_size, lanes)
        self.enable_learning = enable_learning
        
        # Learning structures
        self.stats: Dict[int, ExecutionStats] = defaultdict(ExecutionStats)
        self.hot_paths: Set[int] = set()
        self.optimizations: List[Optimization] = []
        self.optimization_cache: Dict[int, List[Optimization]] = defaultdict(list)
        
        # Adaptive structures
        self.mode_adaptation: Dict[int, int] = {}
        self.vector_lane_adaptation: Dict[int, int] = {}
        self.branch_history: deque = deque(maxlen=1000)
        
        # Performance monitoring
        self.performance_history: deque = deque(maxlen=100)
        self.optimization_threshold: float = 1.5
        self.learning_rate: float = 0.1
        
        # Memory optimization
        self.memory_access_patterns: Dict[int, List[int]] = defaultdict(list)
        self.prefetch_hints: Dict[int, int] = {}
        
        # Load saved knowledge
        self.knowledge_file = "vm_knowledge.pkl"
        self._load_knowledge()
        
        print(f"Self-Learning VM initialized (lanes={lanes}, learning={enable_learning})")

    def step(self):
        if self.halted:
            return
        pc = self.pc
        start_time = time.perf_counter()
        if pc in self.hot_paths and self.enable_learning:
            self._apply_hot_path_optimizations(pc)
        instr = self.fetch() if hasattr(self, 'fetch') else Instruction()
        if getattr(self, 'halted', False):
            return
        self.pc += 1
        if self.enable_learning:
            self._record_execution(pc, instr, start_time)
        if pc in self.mode_adaptation and self.enable_learning:
            adapted_mode = self.mode_adaptation[pc]
            if instr.mode != adapted_mode:
                adapted_instr = Instruction(
                    instr.raw,
                    instr.opcode,
                    instr.rd,
                    instr.rs1,
                    instr.rs2,
                    adapted_mode,
                    instr.imm8
                )
                self.execute(adapted_instr)
                return
        self.execute(instr)
        if self.enable_learning:
            self._post_execution_learning(pc, instr)

    def _record_execution(self, pc: int, instr: Instruction, start_time: float):
        stats = self.stats[pc]
        stats.call_count += 1
        execution_time = time.perf_counter() - start_time
        stats.total_time += execution_time
        stats.avg_time = stats.total_time / stats.call_count
        stats.last_execution = time.perf_counter()
        if instr.opcode in [OPCODES['ADD'], OPCODES['SUB'], OPCODES['MUL']]:
            try:
                stats.operand_values['rs1'].append(self.R[instr.rs1])
                stats.operand_values['rs2'].append(self.R[instr.rs2])
            except Exception:
                pass
        stats.mode_usage[instr.mode] += 1
        stats.hotness = min(1.0, stats.call_count / 1000.0)
        if stats.hotness > 0.5:
            self.hot_paths.add(pc)
        if instr.opcode in [OPCODES['LOAD'], OPCODES['STORE']]:
            try:
                addr = u64(self.R[instr.rs1] + instr.imm8)
                self.memory_access_patterns[pc].append(addr)
                if len(self.memory_access_patterns[pc]) > 10:
                    self._learn_prefetch(pc)
            except Exception:
                pass

    def _learn_prefetch(self, pc: int):
        addresses = self.memory_access_patterns[pc]
        if len(addresses) < 5:
            return
        diffs = [addresses[i+1] - addresses[i] for i in range(len(addresses)-1)]
        if all(d == diffs[0] for d in diffs) and diffs[0] != 0:
            self.prefetch_hints[pc] = addresses[-1] + diffs[0]
            print(f"  Learned prefetch: PC={pc:#x} stride={diffs[0]}")
        elif len(addresses) > 10:
            addr_counts = {}
            for addr in addresses[-50:]:
                addr_counts[addr] = addr_counts.get(addr, 0) + 1
            if max(addr_counts.values()) > 10:
                predicted_addr = max(addr_counts, key=addr_counts.get)
                self.prefetch_hints[pc] = predicted_addr

    def _apply_hot_path_optimizations(self, pc: int):
        if pc in self.optimization_cache:
            for opt in self.optimization_cache[pc]:
                if opt.performance_gain > self.optimization_threshold:
                    self._apply_optimization(opt)
                    opt.times_applied += 1
                    return
        stats = self.stats[pc]
        if stats.call_count > 100:
            self._check_vectorization_opportunity(pc, stats)

    def _check_vectorization_opportunity(self, pc: int, stats: ExecutionStats):
        if len(stats.operand_values['rs1']) < 10:
            return
        arr1 = stats.operand_values['rs1'][-20:]
        arr2 = stats.operand_values['rs2'][-20:]
        if (len(set(arr1)) > len(arr1) / 2 and 
            len(set(arr2)) > len(arr2) / 2):
            self._suggest_vectorization(pc, stats)

    def _suggest_vectorization(self, pc: int, stats: ExecutionStats):
        print(f"  Suggesting vectorization for PC={pc:#x}")
        values = stats.operand_values['rs1'][-100:] + stats.operand_values['rs2'][-100:]
        if values:
            max_val = max(abs(v) for v in values)
            if max_val < 128:
                optimal_mode = MODE_INT8
            elif max_val < 32768:
                optimal_mode = MODE_INT16
            elif max_val < 1e4:
                optimal_mode = MODE_BF16
            else:
                optimal_mode = MODE_FP32
            self.mode_adaptation[pc] = optimal_mode
            print(f"    Adapted mode to {optimal_mode}")

    def _apply_optimization(self, optimization: Optimization):
        pass

    def _post_execution_learning(self, pc: int, instr: Instruction):
        if instr.opcode == OPCODES['JUMP_IF']:
            self.branch_history.append((pc, self.last_cmp))
            if len(self.branch_history) > 10:
                self._learn_branch_pattern()
        if instr.opcode in [OPCODES.get('NOP',-1), OPCODES.get('FENCE',30)]:
            stats = self.stats[pc]
            if stats.call_count > 50:
                self._suggest_nop_removal(pc)

    def _learn_branch_pattern(self):
        if len(self.branch_history) < 10:
            return
        outcomes = [outcome for _, outcome in self.branch_history]
        if all(o == 0 for o in outcomes[-20:]):
            print("  Learned: Branch always false - can optimize")
        elif all(o != 0 for o in outcomes[-20:]):
            print("  Learned: Branch always true - can optimize")

    def _suggest_nop_removal(self, pc: int):
        print(f"  Suggesting NOP removal at PC={pc:#x} (executed {self.stats[pc].call_count} times)")

    def adaptive_tuning(self):
        if not self.enable_learning:
            return
        print("\n=== Adaptive Tuning ===")
        worst_pcs = sorted(
            self.stats.keys(),
            key=lambda x: self.stats[x].avg_time,
            reverse=True
        )[:10]
        for pc in worst_pcs:
            stats = self.stats[pc]
            if stats.avg_time > 0.001:
                print(f"  Slow PC={pc:#x}: avg={stats.avg_time*1000:.2f}ms, count={stats.call_count}")
                self._optimize_slow_instruction(pc)
        self._adapt_data_types()
        self._save_knowledge()

    def _optimize_slow_instruction(self, pc: int):
        stats = self.stats[pc]
        instr = self._get_instruction_at_pc(pc)
        if not instr:
            return
        if instr.opcode in [OPCODES['ADD'], OPCODES['MUL']]:
            if len(self.V[instr.rd]) == 1:
                print(f"    Suggest R-register instead of vector at PC={pc:#x}")

    def _adapt_data_types(self):
        for pc, stats in self.stats.items():
            if stats.call_count < 50:
                continue
            if pc in self.memory_access_patterns:
                values = self.memory_access_patterns[pc]
                if values and len(values) > 10:
                    max_val = max(abs(v) for v in values[-50:])
                    current_mode = self._get_instruction_mode_at_pc(pc)
                    if current_mode is not None:
                        if max_val < 128 and current_mode != MODE_INT8:
                            self.mode_adaptation[pc] = MODE_INT8
                            print(f"  Adapt: PC={pc:#x} → INT8")
                        elif max_val < 32768 and current_mode != MODE_INT16:
                            self.mode_adaptation[pc] = MODE_INT16
                            print(f"  Adapt: PC={pc:#x} → INT16")

    def _get_instruction_at_pc(self, pc: int) -> Optional[Instruction]:
        if pc * 4 >= len(self.program):
            return None
        try:
            import struct
            word = struct.unpack_from('>I', self.program, pc*4)[0]
            return Instruction.decode(word) if hasattr(Instruction, 'decode') else Instruction()
        except Exception:
            return None

    def _get_instruction_mode_at_pc(self, pc: int) -> Optional[int]:
        instr = self._get_instruction_at_pc(pc)
        return instr.mode if instr else None

    def _save_knowledge(self):
        if not self.enable_learning:
            return
        try:
            knowledge = {
                'mode_adaptation': self.mode_adaptation,
                'prefetch_hints': self.prefetch_hints,
                'hot_paths': self.hot_paths,
                'optimizations': self.optimizations,
                'timestamp': time.time()
            }
            with open(self.knowledge_file, 'wb') as f:
                pickle.dump(knowledge, f)
            print(f"  Knowledge saved to {self.knowledge_file}")
        except Exception as e:
            print(f"  Failed to save knowledge: {e}")

    def _load_knowledge(self):
        if not self.enable_learning or not os.path.exists(self.knowledge_file):
            return
        try:
            with open(self.knowledge_file, 'rb') as f:
                knowledge = pickle.load(f)
            self.mode_adaptation = knowledge.get('mode_adaptation', {})
            self.prefetch_hints = knowledge.get('prefetch_hints', {})
            self.hot_paths = knowledge.get('hot_paths', set())
            self.optimizations = knowledge.get('optimizations', [])
            print(f"  Loaded knowledge from {self.knowledge_file} "
                  f"({len(self.mode_adaptation)} adaptations, "
                  f"{len(self.prefetch_hints)} prefetch hints)")
        except Exception as e:
            print(f"  Failed to load knowledge: {e}")

    def run(self, max_steps=10_000_000):
        steps = 0
        last_tune = 0
        try:
            while not self.halted and steps < max_steps:
                self.step()
                steps += 1
                if self.enable_learning and steps % 10000 == 0:
                    if steps - last_tune > 10000:
                        self.adaptive_tuning()
                        last_tune = steps
                if steps % 100000 == 0:
                    self._performance_feedback()
        except KeyboardInterrupt:
            print(f"\nExecution interrupted after {steps} steps")
            self._save_knowledge()
        self.adaptive_tuning()
        self._save_knowledge()
        return steps

    def _performance_feedback(self):
        if not self.stats:
            return
        avg_time = np.mean([s.avg_time for s in self.stats.values() if s.avg_time > 0])
        total_calls = sum(s.call_count for s in self.stats.values())
        self.performance_history.append(avg_time)
        if len(self.performance_history) > 10:
            improvement = (self.performance_history[0] - avg_time) / self.performance_history[0]
            if improvement > 0.1:
                print(f"  Performance improved: {improvement*100:.1f}%")
            elif improvement < -0.1:
                print(f"  Performance degraded: {improvement*100:.1f}%")
                self.learning_rate = min(0.5, self.learning_rate * 1.5)
                print(f"  Learning rate increased to {self.learning_rate:.2f}")
        print(f"  Total ops: {total_calls}, avg time: {avg_time*1000:.3f}ms")

    def print_knowledge(self):
        print("\n=== Learned Knowledge ===")
        print(f"Hot paths: {len(self.hot_paths)}")
        print(f"Mode adaptations: {len(self.mode_adaptation)}")
        print(f"Prefetch hints: {len(self.prefetch_hints)}")
        print(f"Optimizations: {len(self.optimizations)}")
        print("\nTop 5 hottest instructions:")
        hottest = sorted(self.stats.items(), 
                        key=lambda x: x[1].call_count, 
                        reverse=True)[:5]
        for pc, stats in hottest:
            instr = self._get_instruction_at_pc(pc)
            op_name = getattr(instr, 'opcode', 0)
            print(f"  PC={pc:#x}: opcode={op_name} called {stats.call_count} times, "
                  f"avg={stats.avg_time*1000:.3f}ms, hotness={stats.hotness:.2f}")


class NeuralLearningVM(SelfLearningVM):
    def __init__(self, mem_size=64*1024, lanes=8, enable_learning=True):
        super().__init__(mem_size, lanes, enable_learning)
        self.pattern_weights = defaultdict(float)
        self.activation_threshold = 0.7
        print("Neural Learning VM initialized")

    def _recognize_pattern(self, pc: int, instr: Instruction) -> str:
        pattern_hash = hashlib.md5(
            f"{pc}:{instr.opcode}:{instr.mode}".encode()
        ).hexdigest()[:8]
        self.pattern_weights[pattern_hash] += 0.1
        if self.pattern_weights[pattern_hash] > self.activation_threshold:
            return "recognized_pattern"
        return "unknown_pattern"

    def _neural_optimize(self, pc: int, pattern: str):
        if pattern == "recognized_pattern":
            print(f"  Neural optimization: recognized pattern at PC={pc:#x}")
            if pc in self.memory_access_patterns:
                self.prefetch_hints[pc] = self.memory_access_patterns[pc][-1] + 64


# small smoke test helper (not executed on import)
if __name__ == '__main__':
    print('NeuralLearningVM module loaded')
