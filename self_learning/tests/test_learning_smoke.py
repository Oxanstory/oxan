import pytest
from self_learning.smart_self_learning_vm import NeuralLearningVM

def test_neural_learning_vm_smoke():
    vm = NeuralLearningVM(mem_size=1024, lanes=4, enable_learning=False)
    assert hasattr(vm, 'run')
    assert hasattr(vm, 'print_knowledge')
