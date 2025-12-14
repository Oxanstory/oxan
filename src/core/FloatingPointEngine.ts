import Decimal from 'decimal.js';

/**
 * High-Precision Floating Point Arithmetic Engine for Quantum Assembly Language
 * Features:
 * - 32 general-purpose registers for floating point values
 * - Memory management with stack operations
 * - Bitwise operations on floating point representations
 * - Mathematical functions with arbitrary precision
 * - Quantum state simulation capabilities
 */

export interface MemoryCell {
  address: number;
  value: Decimal;
  type: 'float' | 'quantum' | 'metadata';
  timestamp: number;
}

export interface RegisterState {
  registers: Decimal[];
  flags: {
    zero: boolean;
    negative: boolean;
    overflow: boolean;
    precision: boolean;
  };
}

export class FloatingPointEngine {
  private static readonly REGISTER_COUNT = 32;
  private static readonly MEMORY_SIZE = 65536;
  private static readonly STACK_SIZE = 4096;

  private registers: Decimal[];
  private memory: Map<number, MemoryCell>;
  private stack: Decimal[];
  private stackPointer: number;
  private flags: {
    zero: boolean;
    negative: boolean;
    overflow: boolean;
    precision: boolean;
  };
  private memoryCounter: number;

  constructor() {
    // Initialize Decimal.js configuration for high precision
    Decimal.set({
      precision: 128,
      rounding: Decimal.ROUND_HALF_UP,
      toExpNeg: -7,
      toExpPos: 21,
      maxE: 9e15,
      minE: -9e15,
      modulo: Decimal.ROUND_EUCLID,
    });

    this.registers = Array(FloatingPointEngine.REGISTER_COUNT)
      .fill(null)
      .map(() => new Decimal(0));
    this.memory = new Map();
    this.stack = Array(FloatingPointEngine.STACK_SIZE)
      .fill(null)
      .map(() => new Decimal(0));
    this.stackPointer = 0;
    this.flags = {
      zero: false,
      negative: false,
      overflow: false,
      precision: false,
    };
    this.memoryCounter = 0;
  }

  /**
   * Register Operations
   */

  public setRegister(regIndex: number, value: Decimal | number | string): void {
    if (!this.isValidRegister(regIndex)) {
      throw new Error(`Invalid register index: ${regIndex}`);
    }
    this.registers[regIndex] = new Decimal(value);
    this.updateFlags(this.registers[regIndex]);
  }

  public getRegister(regIndex: number): Decimal {
    if (!this.isValidRegister(regIndex)) {
      throw new Error(`Invalid register index: ${regIndex}`);
    }
    return this.registers[regIndex];
  }

  public getAllRegisters(): RegisterState {
    return {
      registers: [...this.registers],
      flags: { ...this.flags },
    };
  }

  public clearRegisters(): void {
    this.registers = this.registers.map(() => new Decimal(0));
    this.flags.zero = true;
  }

  private isValidRegister(index: number): boolean {
    return Number.isInteger(index) && index >= 0 && index < FloatingPointEngine.REGISTER_COUNT;
  }

  /**
   * Arithmetic Operations
   */

  public add(regA: number, regB: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).plus(this.getRegister(regB));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public subtract(regA: number, regB: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).minus(this.getRegister(regB));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public multiply(regA: number, regB: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).times(this.getRegister(regB));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public divide(regA: number, regB: number, destReg?: number): Decimal {
    const divisor = this.getRegister(regB);
    if (divisor.isZero()) {
      throw new Error('Division by zero');
    }
    const result = this.getRegister(regA).dividedBy(divisor);
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public modulo(regA: number, regB: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).modulo(this.getRegister(regB));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public power(regA: number, regB: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).pow(this.getRegister(regB));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public squareRoot(regA: number, destReg?: number): Decimal {
    const value = this.getRegister(regA);
    if (value.isNegative()) {
      throw new Error('Cannot compute square root of negative number');
    }
    const result = value.sqrt();
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  /**
   * Mathematical Functions
   */

  public absolute(regA: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).abs();
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public negate(regA: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).negated();
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public floor(regA: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).floor();
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public ceil(regA: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).ceil();
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public round(regA: number, destReg?: number): Decimal {
    const result = this.getRegister(regA).round();
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public logarithm(regA: number, destReg?: number): Decimal {
    const value = this.getRegister(regA);
    if (value.isNegative() || value.isZero()) {
      throw new Error('Cannot compute logarithm of non-positive number');
    }
    // Natural logarithm approximation using Taylor series
    const result = this.naturalLog(value);
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public exponential(regA: number, destReg?: number): Decimal {
    const result = this.exponentialApprox(this.getRegister(regA));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public sine(regA: number, destReg?: number): Decimal {
    const result = this.sineApprox(this.getRegister(regA));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public cosine(regA: number, destReg?: number): Decimal {
    const result = this.cosineApprox(this.getRegister(regA));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public tangent(regA: number, destReg?: number): Decimal {
    const sine = this.sineApprox(this.getRegister(regA));
    const cosine = this.cosineApprox(this.getRegister(regA));
    if (cosine.isZero()) {
      throw new Error('Tangent undefined at this angle');
    }
    const result = sine.dividedBy(cosine);
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  /**
   * Bitwise Operations on Floating Point Representation
   */

  public bitwiseAnd(regA: number, regB: number, destReg?: number): Decimal {
    const valA = this.getRegister(regA).toHex();
    const valB = this.getRegister(regB).toHex();
    const intA = BigInt(valA);
    const intB = BigInt(valB);
    const result = new Decimal(intA & intB);
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public bitwiseOr(regA: number, regB: number, destReg?: number): Decimal {
    const intA = BigInt(this.getRegister(regA).toHex());
    const intB = BigInt(this.getRegister(regB).toHex());
    const result = new Decimal(intA | intB);
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public bitwiseXor(regA: number, regB: number, destReg?: number): Decimal {
    const intA = BigInt(this.getRegister(regA).toHex());
    const intB = BigInt(this.getRegister(regB).toHex());
    const result = new Decimal(intA ^ intB);
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public bitwiseNot(regA: number, destReg?: number): Decimal {
    const intA = BigInt(this.getRegister(regA).toHex());
    const result = new Decimal(~intA);
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public leftShift(regA: number, shiftAmount: number, destReg?: number): Decimal {
    const intA = BigInt(this.getRegister(regA).toHex());
    const result = new Decimal(intA << BigInt(shiftAmount));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public rightShift(regA: number, shiftAmount: number, destReg?: number): Decimal {
    const intA = BigInt(this.getRegister(regA).toHex());
    const result = new Decimal(intA >> BigInt(shiftAmount));
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  /**
   * Stack Operations
   */

  public push(value: Decimal | number): void {
    if (this.stackPointer >= FloatingPointEngine.STACK_SIZE) {
      throw new Error('Stack overflow');
    }
    this.stack[this.stackPointer] = new Decimal(value);
    this.stackPointer++;
  }

  public pushRegister(regIndex: number): void {
    this.push(this.getRegister(regIndex));
  }

  public pop(): Decimal {
    if (this.stackPointer <= 0) {
      throw new Error('Stack underflow');
    }
    this.stackPointer--;
    return this.stack[this.stackPointer];
  }

  public popToRegister(regIndex: number): Decimal {
    const value = this.pop();
    this.setRegister(regIndex, value);
    return value;
  }

  public peek(): Decimal {
    if (this.stackPointer <= 0) {
      throw new Error('Stack is empty');
    }
    return this.stack[this.stackPointer - 1];
  }

  public clearStack(): void {
    this.stack = Array(FloatingPointEngine.STACK_SIZE)
      .fill(null)
      .map(() => new Decimal(0));
    this.stackPointer = 0;
  }

  public getStackSize(): number {
    return this.stackPointer;
  }

  public getStack(): Decimal[] {
    return this.stack.slice(0, this.stackPointer);
  }

  /**
   * Memory Management
   */

  public writeMemory(address: number, value: Decimal | number, type: 'float' | 'quantum' | 'metadata' = 'float'): void {
    if (address < 0 || address >= FloatingPointEngine.MEMORY_SIZE) {
      throw new Error(`Invalid memory address: ${address}`);
    }
    this.memory.set(address, {
      address,
      value: new Decimal(value),
      type,
      timestamp: Date.now(),
    });
  }

  public readMemory(address: number): Decimal {
    if (address < 0 || address >= FloatingPointEngine.MEMORY_SIZE) {
      throw new Error(`Invalid memory address: ${address}`);
    }
    const cell = this.memory.get(address);
    if (!cell) {
      return new Decimal(0);
    }
    return cell.value;
  }

  public writeMemoryFromRegister(address: number, regIndex: number): void {
    this.writeMemory(address, this.getRegister(regIndex));
  }

  public readMemoryToRegister(address: number, regIndex: number): void {
    const value = this.readMemory(address);
    this.setRegister(regIndex, value);
  }

  public allocateMemory(size: number, type: 'float' | 'quantum' | 'metadata' = 'float'): number {
    const startAddress = this.memoryCounter;
    if (startAddress + size > FloatingPointEngine.MEMORY_SIZE) {
      throw new Error('Memory allocation exceeds available memory');
    }
    for (let i = 0; i < size; i++) {
      this.writeMemory(startAddress + i, new Decimal(0), type);
    }
    this.memoryCounter += size;
    return startAddress;
  }

  public deallocateMemory(startAddress: number, size: number): void {
    for (let i = 0; i < size; i++) {
      this.memory.delete(startAddress + i);
    }
  }

  public getMemoryState(): MemoryCell[] {
    return Array.from(this.memory.values());
  }

  public clearMemory(): void {
    this.memory.clear();
    this.memoryCounter = 0;
  }

  public getMemoryUsage(): { used: number; total: number; percentage: number } {
    return {
      used: this.memory.size,
      total: FloatingPointEngine.MEMORY_SIZE,
      percentage: (this.memory.size / FloatingPointEngine.MEMORY_SIZE) * 100,
    };
  }

  /**
   * Flag Management
   */

  private updateFlags(value: Decimal): void {
    this.flags.zero = value.isZero();
    this.flags.negative = value.isNegative();
    // Overflow detection for operations beyond Decimal precision
    this.flags.overflow = value.toNumber() === Infinity || value.toNumber() === -Infinity;
    this.flags.precision = value.decimalPlaces() > 128;
  }

  public getFlags(): typeof this.flags {
    return { ...this.flags };
  }

  public setFlag(flag: keyof typeof this.flags, value: boolean): void {
    this.flags[flag] = value;
  }

  /**
   * Comparison Operations
   */

  public compare(regA: number, regB: number): number {
    const valA = this.getRegister(regA);
    const valB = this.getRegister(regB);
    return valA.comparedTo(valB);
  }

  public equals(regA: number, regB: number): boolean {
    return this.compare(regA, regB) === 0;
  }

  public greaterThan(regA: number, regB: number): boolean {
    return this.compare(regA, regB) > 0;
  }

  public lessThan(regA: number, regB: number): boolean {
    return this.compare(regA, regB) < 0;
  }

  /**
   * Quantum State Operations (Simplified)
   */

  public initializeQuantumState(regA: number, amplitude: Decimal | number): void {
    const amp = new Decimal(amplitude);
    if (amp.abs().greaterThan(1)) {
      throw new Error('Quantum amplitude must be within [-1, 1]');
    }
    this.writeMemory(regA, amp, 'quantum');
  }

  public superposition(regA: number, regB: number, destReg?: number): Decimal {
    const valA = this.getRegister(regA);
    const valB = this.getRegister(regB);
    // Normalize superposition
    const sumSquares = valA.times(valA).plus(valB.times(valB));
    const norm = sumSquares.sqrt();
    const result = valA.plus(valB).dividedBy(norm.isZero() ? new Decimal(1) : norm);
    const target = destReg !== undefined ? destReg : regA;
    this.setRegister(target, result);
    return result;
  }

  public entangle(regA: number, regB: number): Decimal {
    const valA = this.getRegister(regA);
    const valB = this.getRegister(regB);
    return valA.times(valB);
  }

  /**
   * Utility Functions
   */

  public reset(): void {
    this.clearRegisters();
    this.clearStack();
    this.clearMemory();
  }

  public getEngineState(): {
    registers: Decimal[];
    stackPointer: number;
    flags: typeof this.flags;
    memoryUsage: ReturnType<typeof this.getMemoryUsage>;
  } {
    return {
      registers: [...this.registers],
      stackPointer: this.stackPointer,
      flags: { ...this.flags },
      memoryUsage: this.getMemoryUsage(),
    };
  }

  /**
   * Private Mathematical Helper Functions
   */

  private naturalLog(x: Decimal): Decimal {
    // Taylor series approximation for ln(x)
    // ln(x) = 2 * sum((((x-1)/(x+1))^(2n+1))/(2n+1))
    if (x.isZero() || x.isNegative()) {
      throw new Error('Logarithm undefined for non-positive values');
    }

    let result = new Decimal(0);
    const ratio = x.minus(1).dividedBy(x.plus(1));
    let term = ratio;

    for (let n = 0; n < 100; n++) {
      result = result.plus(term.dividedBy(new Decimal(2 * n + 1)));
      term = term.times(ratio).times(ratio);
      if (term.abs().lessThan(new Decimal(1e-128))) break;
    }

    return result.times(2);
  }

  private exponentialApprox(x: Decimal): Decimal {
    // Taylor series: e^x = sum(x^n / n!)
    let result = new Decimal(1);
    let term = new Decimal(1);
    let factorial = new Decimal(1);

    for (let n = 1; n <= 128; n++) {
      factorial = factorial.times(n);
      term = x.pow(n).dividedBy(factorial);
      result = result.plus(term);
      if (term.abs().lessThan(new Decimal(1e-128))) break;
    }

    return result;
  }

  private sineApprox(x: Decimal): Decimal {
    // Taylor series: sin(x) = sum((-1)^n * x^(2n+1) / (2n+1)!)
    // Normalize to [-2π, 2π]
    const twoPI = new Decimal('6.283185307179586476925286766559005768394338798750211641949');
    const normalized = x.modulo(twoPI);

    let result = normalized;
    let term = normalized;
    let factorial = new Decimal(1);

    for (let n = 1; n <= 128; n++) {
      factorial = factorial.times(new Decimal(2 * n)).times(new Decimal(2 * n + 1));
      term = term
        .times(normalized)
        .times(normalized)
        .times(new Decimal(-1))
        .dividedBy(factorial);
      result = result.plus(term);
      if (term.abs().lessThan(new Decimal(1e-128))) break;
    }

    return result;
  }

  private cosineApprox(x: Decimal): Decimal {
    // Taylor series: cos(x) = sum((-1)^n * x^(2n) / (2n)!)
    const twoPI = new Decimal('6.283185307179586476925286766559005768394338798750211641949');
    const normalized = x.modulo(twoPI);

    let result = new Decimal(1);
    let term = new Decimal(1);
    let factorial = new Decimal(1);

    for (let n = 1; n <= 128; n++) {
      factorial = factorial.times(new Decimal(2 * n - 1)).times(new Decimal(2 * n));
      term = term
        .times(normalized)
        .times(normalized)
        .times(new Decimal(-1))
        .dividedBy(factorial);
      result = result.plus(term);
      if (term.abs().lessThan(new Decimal(1e-128))) break;
    }

    return result;
  }
}

export default FloatingPointEngine;
