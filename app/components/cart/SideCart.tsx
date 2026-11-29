import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Drawer } from '@salla.sa/twilight-theme-engine/drawer';
import { Image, Link } from '@salla.sa/twilight-theme-engine/common';
import { useMoney } from '@salla.sa/twilight-theme-engine/hooks/useMoney';
import { useNumber } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { cart } from '@salla.sa/twilight-theme-engine/api/cart';
import type { Cart, CartItem } from '@salla.sa/twilight-theme-engine/types';
import { SIDE_CART_OPEN_EVENT, freeShippingPercent, moneyAmount } from '../../lib/sideCart';

/**
 * Wajaha's side cart: opens over the page after a product is added (`cart::item.added`)
 * and from the header's bag (`openSideCart()`), so the customer sees the bag, the
 * free-shipping progress and the total without leaving the page. Mounted at
 * `body:end` when the merchant leaves `cart_drawer` on, in place of the toast.
 *
 * The cart is read as the cart page reads it (`cart.queries.currentId()`, then
 * `cart.queries.detail(id)`), only while the drawer is open, and again after each
 * change. Quantities change here only for lines without options: the API wants a
 * line's options with a new quantity, which the cart page's form sends.
 * Styling: `04-components/side-cart.scss`.
 */
export function SideCart() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: cartId, isError: idFailed } = useQuery({
    ...cart.queries.currentId(),
    enabled: open,
  });
  const {
    data,
    isError: cartFailed,
    isPending,
  } = useQuery({
    ...cart.queries.detail(cartId!),
    enabled: open && !!cartId,
  });

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: cart.queries.currentId().queryKey });
    void queryClient.invalidateQueries({ queryKey: ['cart'] });
  }, [queryClient]);

  // Open on an add and on the header's request; refresh on any cart change.
  useEffect(() => {
    const onAdded = () => {
      refresh();
      setOpen(true);
    };
    const onOpen = () => setOpen(true);
    let boundTo: NonNullable<typeof window.salla>['event'] | undefined;
    const bind = () => {
      const event = window.salla?.event;
      if (boundTo || !event?.on) return;
      event.on('cart::item.added', onAdded);
      event.on('cart::updated', refresh);
      boundTo = event;
    };
    bind();
    document.addEventListener('theme::ready', bind);
    document.addEventListener(SIDE_CART_OPEN_EVENT, onOpen);
    return () => {
      document.removeEventListener('theme::ready', bind);
      document.removeEventListener(SIDE_CART_OPEN_EVENT, onOpen);
      boundTo?.off?.('cart::item.added', onAdded);
      boundTo?.off?.('cart::updated', refresh);
    };
  }, [refresh]);

  const close = useCallback(() => setOpen(false), []);
  const items = data?.items ?? [];
  // No cart yet (nothing ever added) reads as an empty bag, not a failure.
  const empty = (open && cartId === null) || (!!data && items.length === 0);
  const failed = idFailed || cartFailed;

  return (
    <Drawer isOpen={open} onClose={close} size="lg" className="wj-side-cart">
      <Drawer.Header onClose={close} className="wj-side-cart__head">
        <span className="wj-side-cart__title">{t('blocks.side_cart.title', 'Your bag')}</span>
        {items.length > 0 && <span className="wj-side-cart__count">{items.length}</span>}
      </Drawer.Header>

      <Drawer.Body className="wj-side-cart__body">
        {failed ? (
          <p className="wj-side-cart__message">
            {t('blocks.side_cart.error', "We couldn't load your bag")}
          </p>
        ) : empty ? (
          <div className="wj-side-cart__empty">
            <p className="wj-side-cart__message">{t('blocks.side_cart.empty', 'Your bag is empty')}</p>
            <Link to="/" className="wj-side-cart__link" onClick={close}>
              {t('blocks.side_cart.start', 'Start shopping')}
            </Link>
          </div>
        ) : !data || isPending ? (
          <div className="wj-side-cart__loading" aria-busy="true">
            <span />
            <span />
          </div>
        ) : (
          <>
            <FreeShipping bar={data.free_shipping_bar} />
            <ul className="wj-side-cart__items">
              {items.map((item) => (
                <SideCartLine key={item.id} item={item} onChanged={refresh} />
              ))}
            </ul>
          </>
        )}
      </Drawer.Body>

      {data && items.length > 0 && !failed && <SideCartFooter cart={data} onClose={close} />}
    </Drawer>
  );
}

/** "Only X away from free shipping" over a bar, or the good news once reached. */
function FreeShipping({ bar }: { bar: Cart['free_shipping_bar'] }) {
  const { t } = useTranslation();
  const { format } = useMoney();
  if (!bar) return null;

  if (bar.has_free_shipping) {
    return (
      <div className="wj-free-shipping is-reached">
        <p>{t('blocks.side_cart.free_reached', 'Your order ships free')}</p>
        <div className="wj-free-shipping__track" aria-hidden="true">
          <span style={{ width: '100%' }} />
        </div>
      </div>
    );
  }

  const percent = freeShippingPercent(bar);
  return (
    <div className="wj-free-shipping">
      <p>
        {t('blocks.side_cart.free_left_before', 'Only')} <b>{format(bar.remaining)}</b>{' '}
        {t('blocks.side_cart.free_left_after', 'away from free shipping')}
      </p>
      <div
        className="wj-free-shipping__track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t('blocks.side_cart.free_progress', 'Progress to free shipping')}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function SideCartLine({ item, onChanged }: { item: CartItem; onChanged: () => void }) {
  const { t } = useTranslation();
  const { format } = useMoney();
  const { format: formatNumber } = useNumber();
  const [busy, setBusy] = useState(false);
  const options = (item.options ?? []).filter((option) => option.name);
  // A new quantity needs the line's options with it; those lines change on the cart page.
  const canStep = !options.length && !item.is_hidden_quantity;
  const max = item.max_quantity && item.max_quantity > 0 ? item.max_quantity : Infinity;

  const run = async (action: () => Promise<unknown> | undefined) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      onChanged();
    } catch {
      // The SDK shows its own error toast; the line keeps its quantity.
    } finally {
      setBusy(false);
    }
  };

  const setQuantity = (quantity: number) =>
    run(() => window.salla?.cart.updateItem({ id: item.id, quantity }));
  const remove = () => run(() => window.salla?.cart.deleteItem(item.id));

  return (
    <li className={`wj-side-cart__line${busy ? ' is-busy' : ''}`}>
      <a href={item.url} className="wj-side-cart__photo" tabIndex={-1} aria-hidden="true">
        {item.product_image && (
          <Image src={item.product_image} alt="" width={96} height={128} sizes="80px" />
        )}
      </a>

      <div className="wj-side-cart__info">
        <a href={item.url} className="wj-side-cart__name">
          {item.product_name}
        </a>
        {options.length > 0 && (
          <ul className="wj-side-cart__options">
            {options.map((option) => (
              <li key={option.id}>
                {option.name}
                {option.value ? `: ${option.value}` : ''}
              </li>
            ))}
          </ul>
        )}

        <div className="wj-side-cart__row">
          {canStep ? (
            <div className="wj-stepper" role="group" aria-label={t('blocks.side_cart.quantity', 'Qty')}>
              <button
                type="button"
                aria-label={t('blocks.side_cart.decrease', 'One less')}
                disabled={busy || item.quantity <= 1}
                onClick={() => setQuantity(item.quantity - 1)}
              >
                −
              </button>
              <span aria-live="polite">{formatNumber(item.quantity)}</span>
              <button
                type="button"
                aria-label={t('blocks.side_cart.increase', 'One more')}
                disabled={busy || item.quantity >= max}
                onClick={() => setQuantity(item.quantity + 1)}
              >
                +
              </button>
            </div>
          ) : (
            <span className="wj-side-cart__qty">
              {t('blocks.side_cart.quantity', 'Qty')}: {formatNumber(item.quantity)}
            </span>
          )}
          <span className="wj-side-cart__total">{format(moneyAmount(item.total))}</span>
        </div>

        <button type="button" className="wj-side-cart__remove" disabled={busy} onClick={remove}>
          {t('blocks.side_cart.remove', 'Remove')}
        </button>
      </div>
    </li>
  );
}

function SideCartFooter({ cart: data, onClose }: { cart: Cart; onClose: () => void }) {
  const { t } = useTranslation();
  const { format } = useMoney();
  return (
    <Drawer.Footer className="wj-side-cart__foot">
      <div className="wj-side-cart__subtotal">
        <span>{t('blocks.side_cart.subtotal', 'Subtotal')}</span>
        <b>{format(moneyAmount(data.sub_total))}</b>
      </div>
      <p className="wj-side-cart__note">
        {t('blocks.side_cart.note', 'Shipping and taxes are calculated at checkout')}
      </p>
      <button
        type="button"
        className="wj-side-cart__checkout"
        onClick={() => void window.salla?.cart.submit()}
      >
        {t('blocks.side_cart.checkout', 'Checkout')}
      </button>
      <Link to="/cart" className="wj-side-cart__link" onClick={onClose}>
        {t('blocks.side_cart.view_cart', 'View bag')}
      </Link>
    </Drawer.Footer>
  );
}
