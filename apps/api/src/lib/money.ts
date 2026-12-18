export interface OrderTotalsInput {
  lineTotalsPaise: readonly number[];
  taxRateBps: number;
  pricesIncludeTax: boolean;
}

export interface OrderTotalsResult {
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
}

export function assertNonNegativeInt(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer`);
  }
  return value;
}

export function assertPositiveInt(value: number, label: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer`);
  }
  return value;
}

/**
 * Calculates an immutable OrderItem line total in integer INR paise.
 */
export function calculateOrderLineTotalPaise(
  unitBasePricePaise: number,
  optionPriceDeltasPaise: readonly number[],
  quantity: number,
): number {
  const base = assertNonNegativeInt(unitBasePricePaise, 'unitBasePricePaise');
  const qty = assertPositiveInt(quantity, 'quantity');

  let optionSum = 0;
  for (const delta of optionPriceDeltasPaise) {
    if (!Number.isInteger(delta)) {
      throw new Error('priceDeltaPaise must be an integer');
    }
    optionSum += delta;
  }

  const unitTotal = base + optionSum;
  if (unitTotal < 0) {
    throw new Error('Effective unit price cannot be negative');
  }

  return unitTotal * qty;
}

/**
 * Computes integer paise subtotal, tax, and total from line totals.
 * Uses integer basis-point arithmetic (100 bps = 1%).
 */
export function calculateOrderTotalsPaise(
  input: OrderTotalsInput,
): OrderTotalsResult {
  if (
    !Number.isInteger(input.taxRateBps) ||
    input.taxRateBps < 0 ||
    input.taxRateBps > 10000
  ) {
    throw new Error('taxRateBps must be an integer between 0 and 10000');
  }

  let linesSum = 0;
  for (const line of input.lineTotalsPaise) {
    linesSum += assertNonNegativeInt(line, 'lineTotalPaise');
  }

  if (input.pricesIncludeTax) {
    const subtotalPaise = Math.round(
      (linesSum * 10000) / (10000 + input.taxRateBps),
    );
    const taxPaise = linesSum - subtotalPaise;
    return {
      subtotalPaise,
      taxPaise,
      totalPaise: linesSum,
    };
  }

  const taxPaise = Math.round((linesSum * input.taxRateBps) / 10000);
  return {
    subtotalPaise: linesSum,
    taxPaise,
    totalPaise: linesSum + taxPaise,
  };
}
