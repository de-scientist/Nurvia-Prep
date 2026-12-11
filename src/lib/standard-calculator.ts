/**
 * Pure, deterministic standard calculator engine for QuizNurse.
 * Avoids eval() or dynamic expression execution.
 * Supports digits 0-9, +, -, ×, ÷, decimal point, %, ±, C, CE, backspace,
 * chained sequential arithmetic, floating-point precision cleanup, and division-by-zero error handling.
 */

export type CalcOperator = '+' | '-' | '×' | '÷';

export interface CalculatorState {
  display: string;
  accumulator: number | null;
  pendingOperator: CalcOperator | null;
  waitingForOperand: boolean;
  lastOperand: number | null;
  lastOperator: CalcOperator | null;
  error: string | null;
  expression: string;
  history: string[];
}

export const INITIAL_CALCULATOR_STATE: CalculatorState = {
  display: '0',
  accumulator: null,
  pendingOperator: null,
  waitingForOperand: false,
  lastOperand: null,
  lastOperator: null,
  error: null,
  expression: '',
  history: [],
};

function formatCalcNumber(num: number): string {
  if (!Number.isFinite(num)) return 'Error';
  // Clean IEEE-754 rounding artifacts (e.g. 0.1 + 0.2 -> 0.3)
  const rounded = parseFloat(num.toFixed(10));
  if (Object.is(rounded, -0)) return '0';
  return String(rounded);
}

function applyOperator(a: number, b: number, op: CalcOperator): { value: number; error: string | null } {
  switch (op) {
    case '+':
      return { value: a + b, error: null };
    case '-':
      return { value: a - b, error: null };
    case '×':
      return { value: a * b, error: null };
    case '÷':
      if (b === 0) {
        return { value: 0, error: 'Cannot divide by 0' };
      }
      return { value: a / b, error: null };
  }
}

export function inputDigit(state: CalculatorState, digit: string): CalculatorState {
  if (!/^[0-9]$/.test(digit)) return state;
  if (state.error) {
    return {
      ...INITIAL_CALCULATOR_STATE,
      history: state.history,
      display: digit,
    };
  }
  if (state.waitingForOperand) {
    return {
      ...state,
      display: digit,
      waitingForOperand: false,
    };
  }
  const nextDisplay = state.display === '0' ? digit : state.display.length < 16 ? state.display + digit : state.display;
  return {
    ...state,
    display: nextDisplay,
  };
}

export function inputDecimal(state: CalculatorState): CalculatorState {
  if (state.error) {
    return {
      ...INITIAL_CALCULATOR_STATE,
      history: state.history,
      display: '0.',
    };
  }
  if (state.waitingForOperand) {
    return {
      ...state,
      display: '0.',
      waitingForOperand: false,
    };
  }
  if (state.display.includes('.')) return state;
  return {
    ...state,
    display: state.display + '.',
  };
}

export function clearAll(state: CalculatorState): CalculatorState {
  return {
    ...INITIAL_CALCULATOR_STATE,
    history: state.history,
  };
}

export function clearEntry(state: CalculatorState): CalculatorState {
  if (state.error) {
    return clearAll(state);
  }
  return {
    ...state,
    display: '0',
    waitingForOperand: false,
  };
}

export function backspaceDigit(state: CalculatorState): CalculatorState {
  if (state.error) {
    return clearAll(state);
  }
  if (state.waitingForOperand) return state;
  if (state.display.length <= 1 || (state.display.length === 2 && state.display.startsWith('-'))) {
    return { ...state, display: '0' };
  }
  return {
    ...state,
    display: state.display.slice(0, -1),
  };
}

export function toggleSign(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  if (state.display === '0') return state;
  const next = state.display.startsWith('-') ? state.display.slice(1) : '-' + state.display;
  return {
    ...state,
    display: next,
  };
}

export function applyPercentage(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  const current = parseFloat(state.display);
  if (!Number.isFinite(current)) return state;
  const pct =
    state.accumulator !== null && (state.pendingOperator === '+' || state.pendingOperator === '-')
      ? (state.accumulator * current) / 100
      : current / 100;
  return {
    ...state,
    display: formatCalcNumber(pct),
    waitingForOperand: false,
  };
}

export function inputOperator(state: CalculatorState, nextOp: CalcOperator): CalculatorState {
  if (state.error) return state;
  const inputValue = parseFloat(state.display);
  if (!Number.isFinite(inputValue)) return state;

  if (state.accumulator === null) {
    return {
      ...state,
      accumulator: inputValue,
      pendingOperator: nextOp,
      waitingForOperand: true,
      expression: `${formatCalcNumber(inputValue)} ${nextOp}`,
    };
  }

  if (state.waitingForOperand) {
    return {
      ...state,
      pendingOperator: nextOp,
      expression: `${formatCalcNumber(state.accumulator)} ${nextOp}`,
    };
  }

  const op = state.pendingOperator ?? nextOp;
  const { value, error } = applyOperator(state.accumulator, inputValue, op);
  if (error) {
    return {
      ...state,
      display: 'Error',
      error,
      accumulator: null,
      pendingOperator: null,
      waitingForOperand: true,
      expression: `${formatCalcNumber(state.accumulator)} ${op} ${formatCalcNumber(inputValue)}`,
    };
  }

  const formatted = formatCalcNumber(value);
  return {
    ...state,
    display: formatted,
    accumulator: value,
    pendingOperator: nextOp,
    waitingForOperand: true,
    expression: `${formatted} ${nextOp}`,
  };
}

export function evaluateEquals(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  const current = parseFloat(state.display);
  if (!Number.isFinite(current)) return state;

  if (state.accumulator !== null && state.pendingOperator) {
    const { value, error } = applyOperator(state.accumulator, current, state.pendingOperator);
    const expr = `${formatCalcNumber(state.accumulator)} ${state.pendingOperator} ${formatCalcNumber(current)}`;
    if (error) {
      return {
        ...state,
        display: 'Error',
        error,
        accumulator: null,
        pendingOperator: null,
        waitingForOperand: true,
        expression: expr,
      };
    }
    const formatted = formatCalcNumber(value);
    return {
      ...state,
      display: formatted,
      accumulator: null,
      pendingOperator: null,
      lastOperand: current,
      lastOperator: state.pendingOperator,
      waitingForOperand: true,
      expression: `${expr} =`,
      history: [`${expr} = ${formatted}`, ...state.history].slice(0, 5),
    };
  }

  // Repeated equals presses (e.g. 5 + 2 = = -> 9)
  if (state.lastOperator && state.lastOperand !== null) {
    const { value, error } = applyOperator(current, state.lastOperand, state.lastOperator);
    const expr = `${formatCalcNumber(current)} ${state.lastOperator} ${formatCalcNumber(state.lastOperand)}`;
    if (error) {
      return {
        ...state,
        display: 'Error',
        error,
        accumulator: null,
        pendingOperator: null,
        waitingForOperand: true,
        expression: expr,
      };
    }
    const formatted = formatCalcNumber(value);
    return {
      ...state,
      display: formatted,
      waitingForOperand: true,
      expression: `${expr} =`,
      history: [`${expr} = ${formatted}`, ...state.history].slice(0, 5),
    };
  }

  return state;
}

export function handleCalculatorInput(state: CalculatorState, key: string): CalculatorState {
  if (/^[0-9]$/.test(key)) return inputDigit(state, key);
  switch (key) {
    case '.':
      return inputDecimal(state);
    case '+':
      return inputOperator(state, '+');
    case '-':
      return inputOperator(state, '-');
    case '×':
    case '*':
      return inputOperator(state, '×');
    case '÷':
    case '/':
      return inputOperator(state, '÷');
    case '%':
      return applyPercentage(state);
    case '±':
      return toggleSign(state);
    case 'C':
    case 'Escape':
      return clearAll(state);
    case 'CE':
    case 'Delete':
      return clearEntry(state);
    case '⌫':
    case 'Backspace':
      return backspaceDigit(state);
    case '=':
    case 'Enter':
      return evaluateEquals(state);
    default:
      return state;
  }
}
