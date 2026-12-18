import {
  calculateCartLineTotalPaise,
  calculateCartLineUnitPricePaise,
  clampCartQuantity,
  describeOptionGroupRule,
  formatDietaryTagLabel,
  formatPaiseToInr,
  formatPriceDeltaInr,
  getEffectiveMinSelect,
  MAX_CART_LINE_QUANTITY,
  validateItemOptionSelections,
  type MenuItemDto,
  type MenuOptionGroupDto,
} from '@cafe/shared';
import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import { useCart } from '../../app/cart-store';
import { Button } from '../../components/ui/Button';
import { trapFocusKeyDown } from '../../components/ui/focus-utils';
import { CloseIcon, MinusIcon, PlusIcon } from '../../components/ui/Icons';

function getInitialSelectedIds(
  item: MenuItemDto,
  providedOptionIds?: readonly string[],
): string[] {
  if (providedOptionIds) {
    const validIds = new Set<string>();
    for (const group of item.optionGroups) {
      for (const option of group.options) {
        if (option.isAvailable && providedOptionIds.includes(option.id)) {
          validIds.add(option.id);
        }
      }
    }
    return Array.from(validIds);
  }

  // Pre-select nothing so user intentionally confirms required options,
  // or should single-choice required groups remain explicit? Leaving unset
  // guarantees required validation is visible and intentional.
  return [];
}

function OptionGroupFieldset({
  group,
  selectedIds,
  errorMessage,
  onSelectSingle,
  onToggleMulti,
}: {
  group: MenuOptionGroupDto;
  selectedIds: readonly string[];
  errorMessage?: string;
  onSelectSingle: (group: MenuOptionGroupDto, optionId: string | null) => void;
  onToggleMulti: (group: MenuOptionGroupDto, optionId: string) => void;
}) {
  const isSingleSelect = group.maxSelect === 1;
  const minSelect = getEffectiveMinSelect(group);
  const selectedInGroup = group.options.filter((opt) =>
    selectedIds.includes(opt.id),
  );
  const selectedCount = selectedInGroup.length;
  const maxReached = !isSingleSelect && selectedCount >= group.maxSelect;

  return (
    <fieldset className="m-0 border-0 border-t border-olive-nocturne/15 pt-5 p-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <legend className="font-display text-xl font-medium text-olive-nocturne">
          {group.name}
        </legend>
        <span
          className={`rounded-[2px] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] ${
            minSelect > 0
              ? 'bg-oxblood/10 text-oxblood'
              : 'bg-limestone/70 text-charcoal-olive'
          }`}
        >
          {describeOptionGroupRule(group)}
        </span>
      </div>

      {errorMessage && (
        <p role="alert" className="mt-2 m-0 text-xs font-semibold text-oxblood">
          {errorMessage}
        </p>
      )}

      <div className="mt-3 space-y-2">
        {isSingleSelect && minSelect === 0 && (
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-[2px] border border-olive-nocturne/20 bg-parchment px-3.5 py-2.5 text-sm hover:border-olive-nocturne/45">
            <span className="flex items-center gap-3">
              <input
                type="radio"
                name={`option-group-${group.id}`}
                checked={selectedCount === 0}
                onChange={() => {
                  onSelectSingle(group, null);
                }}
                className="h-4 w-4 accent-oxblood"
              />
              <span className="text-charcoal-olive">No preference / None</span>
            </span>
            <span className="text-xs text-charcoal-olive/70">Included</span>
          </label>
        )}

        {group.options.map((option) => {
          const isChecked = selectedIds.includes(option.id);
          const isDisabled = !option.isAvailable || (maxReached && !isChecked);

          return (
            <label
              key={option.id}
              className={`flex min-h-[44px] items-center justify-between gap-3 rounded-[2px] border px-3.5 py-2.5 text-sm transition-colors ${
                isDisabled
                  ? 'cursor-not-allowed border-olive-nocturne/10 bg-limestone/35 opacity-60'
                  : isChecked
                    ? 'cursor-pointer border-oxblood bg-oxblood/5'
                    : 'cursor-pointer border-olive-nocturne/20 bg-parchment hover:border-olive-nocturne/45'
              }`}
            >
              <span className="flex items-center gap-3">
                <input
                  type={isSingleSelect ? 'radio' : 'checkbox'}
                  name={isSingleSelect ? `option-group-${group.id}` : undefined}
                  checked={isChecked}
                  disabled={isDisabled}
                  onChange={() => {
                    if (isSingleSelect) {
                      onSelectSingle(group, option.id);
                    } else {
                      onToggleMulti(group, option.id);
                    }
                  }}
                  className="h-4 w-4 accent-oxblood"
                />
                <span className="font-medium text-olive-nocturne">
                  {option.name}
                  {!option.isAvailable && (
                    <span className="ml-2 text-xs font-semibold uppercase tracking-wider text-oxblood">
                      (Unavailable)
                    </span>
                  )}
                </span>
              </span>

              <span className="shrink-0 text-xs font-semibold text-charcoal-olive">
                {formatPriceDeltaInr(option.priceDeltaPaise)}
              </span>
            </label>
          );
        })}
      </div>

      {!isSingleSelect && (
        <p className="mt-2 m-0 text-[11px] text-charcoal-olive/75">
          Selected {String(selectedCount)} of {String(group.maxSelect)} maximum
        </p>
      )}
    </fieldset>
  );
}

export function ItemCustomizationModal() {
  const {
    customizationState,
    closeCustomizer,
    addItem,
    updateLineConfiguration,
  } = useCart();

  if (!customizationState) {
    return null;
  }

  const key =
    customizationState.mode === 'edit'
      ? `edit-${customizationState.lineId}`
      : `add-${customizationState.item.id}`;

  return (
    <ItemCustomizationDialogInner
      key={key}
      item={customizationState.item}
      mode={customizationState.mode}
      lineId={
        customizationState.mode === 'edit' ? customizationState.lineId : undefined
      }
      initialOptionIds={
        customizationState.mode === 'edit'
          ? customizationState.initialOptionIds
          : undefined
      }
      initialQuantity={
        customizationState.mode === 'edit'
          ? customizationState.initialQuantity
          : 1
      }
      onClose={closeCustomizer}
      onSubmitAdd={addItem}
      onSubmitEdit={updateLineConfiguration}
    />
  );
}

function ItemCustomizationDialogInner({
  item,
  mode,
  lineId,
  initialOptionIds,
  initialQuantity,
  onClose,
  onSubmitAdd,
  onSubmitEdit,
}: {
  item: MenuItemDto;
  mode: 'add' | 'edit';
  lineId?: string;
  initialOptionIds?: readonly string[];
  initialQuantity: number;
  onClose: () => void;
  onSubmitAdd: (
    item: MenuItemDto,
    selectedOptionIds: readonly string[],
    quantity: number,
  ) => { ok: boolean; message: string };
  onSubmitEdit: (
    lineId: string,
    item: MenuItemDto,
    selectedOptionIds: readonly string[],
    quantity: number,
  ) => { ok: boolean; message: string };
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>(() =>
    getInitialSelectedIds(item, initialOptionIds),
  );
  const [quantity, setQuantity] = useState<number>(() =>
    clampCartQuantity(initialQuantity),
  );
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      trapFocusKeyDown(event, dialogRef.current);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const validation = useMemo(
    () => validateItemOptionSelections(item, selectedOptionIds),
    [item, selectedOptionIds],
  );

  const errorByGroupId = useMemo(() => {
    const map = new Map<string, string>();
    if (!showValidationErrors) {
      return map;
    }
    for (const err of validation.groupErrors) {
      if (!map.has(err.groupId)) {
        map.set(err.groupId, err.message);
      }
    }
    return map;
  }, [showValidationErrors, validation.groupErrors]);

  const unitPricePaise = calculateCartLineUnitPricePaise(
    item.basePricePaise,
    validation.selectedOptions,
  );
  const estimatedLineTotalPaise = calculateCartLineTotalPaise(
    unitPricePaise,
    quantity,
  );

  const handleSelectSingle = (
    group: MenuOptionGroupDto,
    optionId: string | null,
  ) => {
    const groupOptionIds = new Set(group.options.map((opt) => opt.id));
    setSelectedOptionIds((prev) => {
      const remaining = prev.filter((id) => !groupOptionIds.has(id));
      return optionId ? [...remaining, optionId] : remaining;
    });
    setSubmitError(null);
  };

  const handleToggleMulti = (group: MenuOptionGroupDto, optionId: string) => {
    const groupOptionIds = new Set(group.options.map((opt) => opt.id));
    setSelectedOptionIds((prev) => {
      if (prev.includes(optionId)) {
        return prev.filter((id) => id !== optionId);
      }
      const currentGroupCount = prev.filter((id) =>
        groupOptionIds.has(id),
      ).length;
      if (currentGroupCount >= group.maxSelect) {
        return prev;
      }
      return [...prev, optionId];
    });
    setSubmitError(null);
  };

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item.isAvailable) {
      setSubmitError('This item is currently sold out.');
      return;
    }
    if (!validation.valid) {
      setShowValidationErrors(true);
      setSubmitError('Please complete the required option selections above.');
      return;
    }

    const result =
      mode === 'edit' && lineId
        ? onSubmitEdit(lineId, item, selectedOptionIds, quantity)
        : onSubmitAdd(item, selectedOptionIds, quantity);

    if (!result.ok) {
      setShowValidationErrors(true);
      setSubmitError(result.message);
      return;
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-olive-nocturne/60"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customizer-dialog-title"
        className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[4px] border border-olive-nocturne/25 bg-parchment text-charcoal-olive shadow-xl sm:rounded-[2px]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-olive-nocturne/15 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
              {item.categoryName}
            </p>
            <h2
              id="customizer-dialog-title"
              className="mt-1 font-display text-2xl leading-tight font-medium text-olive-nocturne sm:text-[28px]"
            >
              {item.name}
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close item customization dialog"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/25 text-olive-nocturne transition-colors hover:bg-limestone/60"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 sm:px-6">
            <div>
              <p className="m-0 text-sm leading-relaxed text-charcoal-olive">
                {item.description}
              </p>

              {(item.dietaryTags.length > 0 || item.allergens.length > 0) && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-charcoal-olive/80">
                  {item.dietaryTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/45 px-2 py-0.5 text-[11px] font-medium text-olive-nocturne"
                    >
                      {formatDietaryTagLabel(tag)}
                    </span>
                  ))}
                  {item.allergens.length > 0 && (
                    <span>Allergens: {item.allergens.join(', ')}</span>
                  )}
                </div>
              )}
            </div>

            {item.optionGroups.map((group) => (
              <OptionGroupFieldset
                key={group.id}
                group={group}
                selectedIds={selectedOptionIds}
                errorMessage={errorByGroupId.get(group.id)}
                onSelectSingle={handleSelectSingle}
                onToggleMulti={handleToggleMulti}
              />
            ))}

            <div className="border-t border-olive-nocturne/15 pt-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="m-0 text-sm font-semibold text-olive-nocturne">
                    Quantity
                  </p>
                  <p className="m-0 text-xs text-charcoal-olive/75">
                    Up to {String(MAX_CART_LINE_QUANTITY)} per item line
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1}
                    onClick={() => {
                      setQuantity((q) => clampCartQuantity(q - 1));
                    }}
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/30 bg-parchment text-olive-nocturne hover:bg-limestone/50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <MinusIcon />
                  </button>

                  <span
                    aria-live="polite"
                    className="min-w-[2.5rem] text-center text-sm font-semibold text-olive-nocturne"
                  >
                    {quantity}
                  </span>

                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= MAX_CART_LINE_QUANTITY}
                    onClick={() => {
                      setQuantity((q) => clampCartQuantity(q + 1));
                    }}
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/30 bg-parchment text-olive-nocturne hover:bg-limestone/50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <PlusIcon />
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-[2px] border border-olive-nocturne/15 bg-limestone/45 p-4 text-xs">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-olive-nocturne">
                Transparent Price Preview
              </p>
              <dl className="mt-2 m-0 space-y-1">
                <div className="flex justify-between">
                  <dt>Base price</dt>
                  <dd className="m-0 font-medium">
                    {formatPaiseToInr(item.basePricePaise)}
                  </dd>
                </div>
                {validation.optionsDeltaPaise !== 0 && (
                  <div className="flex justify-between">
                    <dt>Selected options</dt>
                    <dd className="m-0 font-medium">
                      {formatPriceDeltaInr(validation.optionsDeltaPaise)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt>Unit price × {String(quantity)}</dt>
                  <dd className="m-0 font-semibold text-olive-nocturne">
                    {formatPaiseToInr(unitPricePaise)} × {String(quantity)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-olive-nocturne/15 pt-1.5 text-sm font-semibold text-olive-nocturne">
                  <dt>Estimated line total</dt>
                  <dd className="m-0">
                    {formatPaiseToInr(estimatedLineTotalPaise)}
                  </dd>
                </div>
              </dl>
              <p className="mt-2 m-0 text-[11px] text-charcoal-olive/80">
                Estimated preview only. Authoritative totals and taxes are
                recalculated by the server at checkout.
              </p>
            </div>
          </div>

          <div className="border-t border-olive-nocturne/15 bg-parchment px-5 py-4 sm:px-6">
            {submitError && (
              <p
                role="alert"
                className="mb-3 m-0 text-xs font-semibold text-oxblood"
              >
                {submitError}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              disabled={!item.isAvailable}
              className="w-full"
            >
              {!item.isAvailable
                ? 'Currently Sold Out'
                : mode === 'edit'
                  ? `Update Cart Item — ${formatPaiseToInr(estimatedLineTotalPaise)}`
                  : `Add to Cart — ${formatPaiseToInr(estimatedLineTotalPaise)}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
