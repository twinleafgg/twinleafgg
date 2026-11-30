import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';
import { playSfx } from '../../sfx';
import styles from './DropdownMenu.module.css';

export type DropdownMenuItem = {
  id: string;
  label: ReactNode;
  disabled?: boolean;
  /** Marks the currently selected option (e.g. active format). */
  selected?: boolean;
  /** Semantic color for destructive / caution actions. */
  tone?: 'default' | 'danger' | 'warn';
  onSelect?: () => void;
};

export type DropdownMenuPlacement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';

export type DropdownMenuTriggerRenderProps = {
  ref: Ref<HTMLButtonElement>;
  'aria-expanded': boolean;
  'aria-haspopup': 'menu';
  'aria-controls': string;
  'aria-label'?: string;
  'data-open': 'true' | 'false';
  onClick: () => void;
};

export type DropdownMenuProps = {
  items: DropdownMenuItem[];
  /** Controlled open state. Omit for uncontrolled. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Fired after an item is chosen (in addition to item.onSelect). */
  onSelect?: (item: DropdownMenuItem) => void;
  /**
   * Optional trigger. Pass a string for the default styled button label,
   * a custom node (wrapped in the default button), or omit to render a
   * standalone panel when open.
   */
  trigger?: ReactNode;
  /**
   * Custom trigger element (e.g. LiveTabPill). Receives a11y + click props
   * so the caller owns the button without nesting.
   */
  renderTrigger?: (props: DropdownMenuTriggerRenderProps) => ReactNode;
  /** Accessible name when using the default trigger button. */
  'aria-label'?: string;
  className?: string;
  triggerClassName?: string;
  panelClassName?: string;
  /** Stretch the root to fill the parent width (row menus, etc.). */
  fullWidth?: boolean;
  placement?: DropdownMenuPlacement;
  /** Close the menu after selecting an item. Default true. */
  closeOnSelect?: boolean;
  /** Render the panel in a portal with fixed positioning (avoids overflow clipping). */
  portal?: boolean;
  /** Controlled highlighted index among `items`. */
  activeIndex?: number;
  defaultActiveIndex?: number;
  onActiveIndexChange?: (index: number) => void;
};

function firstEnabledIndex(items: DropdownMenuItem[]): number {
  const idx = items.findIndex((item) => !item.disabled);
  return idx === -1 ? 0 : idx;
}

function lastEnabledIndex(items: DropdownMenuItem[]): number {
  for (let i = items.length - 1; i >= 0; i -= 1) {
    if (!items[i]?.disabled) {
      return i;
    }
  }
  return 0;
}

function nextEnabledIndex(items: DropdownMenuItem[], from: number, delta: number): number {
  if (items.length === 0) {
    return 0;
  }
  let i = from;
  for (let n = 0; n < items.length; n += 1) {
    i = (i + delta + items.length) % items.length;
    if (!items[i]?.disabled) {
      return i;
    }
  }
  return from;
}

function preferredActiveIndex(items: DropdownMenuItem[], fallback?: number): number {
  const selected = items.findIndex((item) => item.selected && !item.disabled);
  if (selected >= 0) {
    return selected;
  }
  if (fallback != null && fallback >= 0 && fallback < items.length && !items[fallback]?.disabled) {
    return fallback;
  }
  return firstEnabledIndex(items);
}

export function DropdownMenu({
  items,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  trigger,
  renderTrigger,
  'aria-label': ariaLabel,
  className,
  triggerClassName,
  panelClassName,
  fullWidth = false,
  placement = 'bottom-start',
  closeOnSelect = true,
  portal = false,
  activeIndex: activeIndexProp,
  defaultActiveIndex,
  onActiveIndexChange,
}: DropdownMenuProps) {
  const isOpenControlled = openProp !== undefined;
  const isActiveControlled = activeIndexProp !== undefined;
  const [openUncontrolled, setOpenUncontrolled] = useState(defaultOpen);
  const [activeUncontrolled, setActiveUncontrolled] = useState(
    () => preferredActiveIndex(items, defaultActiveIndex),
  );
  const [portalStyle, setPortalStyle] = useState<CSSProperties | undefined>();

  const open = isOpenControlled ? openProp : openUncontrolled;
  const activeIndex = isActiveControlled ? activeIndexProp : activeUncontrolled;

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const panelId = useId();
  const hasTrigger = trigger !== undefined || renderTrigger !== undefined;

  const setOpen = useCallback(
    (next: boolean) => {
      if (next && !open) {
        playSfx('uiDropnav');
      }
      if (!isOpenControlled) {
        setOpenUncontrolled(next);
      }
      onOpenChange?.(next);
    },
    [isOpenControlled, onOpenChange, open],
  );

  const setActiveIndex = useCallback(
    (next: number) => {
      if (!isActiveControlled) {
        setActiveUncontrolled(next);
      }
      onActiveIndexChange?.(next);
    },
    [isActiveControlled, onActiveIndexChange],
  );

  const close = useCallback(() => {
    setOpen(false);
    if (hasTrigger) {
      triggerRef.current?.focus();
    }
  }, [hasTrigger, setOpen]);

  const selectItem = useCallback(
    (item: DropdownMenuItem) => {
      if (item.disabled) {
        return;
      }
      item.onSelect?.();
      onSelect?.(item);
      if (closeOnSelect) {
        close();
      }
    },
    [close, closeOnSelect, onSelect],
  );

  const updatePortalPosition = useCallback(() => {
    if (!portal || !open) {
      setPortalStyle(undefined);
      return;
    }
    const el = triggerRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const gap = 8;
    const next: CSSProperties = { position: 'fixed', zIndex: 80 };
    if (placement.startsWith('top')) {
      next.bottom = window.innerHeight - rect.top + gap;
    } else {
      next.top = rect.bottom + gap;
    }
    if (placement.endsWith('end')) {
      next.right = window.innerWidth - rect.right;
    } else {
      next.left = rect.left;
    }
    setPortalStyle(next);
  }, [open, placement, portal]);

  useLayoutEffect(() => {
    updatePortalPosition();
  }, [updatePortalPosition, items.length]);

  useEffect(() => {
    if (!portal || !open) {
      return;
    }
    function onReposition() {
      updatePortalPosition();
    }
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, portal, updatePortalPosition]);

  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) {
      return;
    }
    wasOpenRef.current = true;
    const start = preferredActiveIndex(items, defaultActiveIndex);
    setActiveIndex(start);
    queueMicrotask(() => {
      itemRefs.current[start]?.focus({ preventScroll: true });
    });
  }, [open, defaultActiveIndex, items, setActiveIndex]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    }
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      const inRoot = rootRef.current?.contains(target);
      const inPanel = panelRef.current?.contains(target);
      if (!inRoot && !inPanel) {
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, close, setOpen]);

  const panelPlacementClass = useMemo(() => {
    if (portal) {
      return styles.panelPortal;
    }
    if (!hasTrigger) {
      return styles.panelStandalone;
    }
    const parts = [styles.panelAnchored];
    if (placement.endsWith('end')) {
      parts.push(styles.panelAnchoredEnd);
    }
    if (placement.startsWith('top')) {
      parts.push(styles.panelAnchoredTop);
    }
    return cn(...parts);
  }, [hasTrigger, placement, portal]);

  function moveActive(next: number) {
    setActiveIndex(next);
    queueMicrotask(() => {
      itemRefs.current[next]?.focus({ preventScroll: true });
    });
  }

  function onPanelKeyDown(e: ReactKeyboardEvent<HTMLUListElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(nextEnabledIndex(items, activeIndex, 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(nextEnabledIndex(items, activeIndex, -1));
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      moveActive(firstEnabledIndex(items));
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      moveActive(lastEnabledIndex(items));
    }
  }

  const triggerA11y: DropdownMenuTriggerRenderProps = {
    ref: triggerRef,
    'aria-expanded': open,
    'aria-haspopup': 'menu',
    'aria-controls': panelId,
    'aria-label': ariaLabel,
    'data-open': open ? 'true' : 'false',
    onClick: () => setOpen(!open),
  };

  function renderDefaultTrigger(label: ReactNode) {
    return (
      <button
        ref={triggerRef}
        type="button"
        className={cn(styles.trigger, open && styles.triggerOpen, triggerClassName)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={panelId}
        aria-label={ariaLabel}
        data-open={open ? 'true' : 'false'}
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
    );
  }

  function renderTriggerNode() {
    if (renderTrigger) {
      return renderTrigger(triggerA11y);
    }
    if (trigger === undefined) {
      return null;
    }
    return renderDefaultTrigger(trigger);
  }

  const showPanel = open && (!portal || portalStyle != null);

  const panel = showPanel ? (
    <ul
      ref={panelRef}
      id={panelId}
      className={cn(styles.panel, panelPlacementClass, panelClassName)}
      role="menu"
      tabIndex={-1}
      style={portal ? portalStyle : undefined}
      aria-activedescendant={items[activeIndex] ? `${panelId}-item-${items[activeIndex].id}` : undefined}
      onKeyDown={onPanelKeyDown}
    >
      {items.map((item, index) => {
        const isActive = index === activeIndex && !item.disabled;
        const tone = item.tone ?? 'default';
        return (
          <li key={item.id} role="none">
            <button
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              id={`${panelId}-item-${item.id}`}
              type="button"
              role="menuitem"
              className={cn(
                styles.item,
                isActive && styles.itemActive,
                item.selected && styles.itemSelected,
                tone === 'danger' && styles.itemDanger,
                tone === 'warn' && styles.itemWarn,
                item.disabled && styles.itemDisabled,
              )}
              disabled={item.disabled}
              tabIndex={isActive ? 0 : -1}
              onMouseEnter={() => {
                if (!item.disabled) {
                  setActiveIndex(index);
                }
              }}
              onClick={() => selectItem(item)}
            >
              <span className={styles.itemLabel}>{item.label}</span>
            </button>
          </li>
        );
      })}
    </ul>
  ) : null;

  return (
    <div className={cn(styles.root, fullWidth && styles.rootFullWidth, className)} ref={rootRef}>
      {renderTriggerNode()}
      {portal && panel ? createPortal(panel, document.body) : panel}
    </div>
  );
}
