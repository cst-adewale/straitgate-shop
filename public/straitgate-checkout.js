(function () {
  const byId = id => document.getElementById(id);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const money = value => '₦' + Number(value || 0).toLocaleString('en-NG', {maximumFractionDigits:2});

  const STATES = [
    'Lagos', 'Abuja (FCT)', 'Ogun', 'Oyo', 'Rivers', 'Delta', 'Edo', 'Anambra', 'Enugu',
    'Kano', 'Kaduna', 'Akwa Ibom', 'Cross River', 'Ekiti', 'Imo', 'Kwara', 'Nasarawa',
    'Niger', 'Ondo', 'Osun', 'Plateau', 'Abia', 'Adamawa', 'Bauchi', 'Bayelsa', 'Benue',
    'Borno', 'Ebonyi', 'Gombe', 'Jigawa', 'Katsina', 'Kebbi', 'Kogi', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'
  ];

  let cart = {};
  let selected = new Set();
  let products = [];
  let account = null;
  let deliveryMethod = 'doorstep';
  let selectedState = 'Lagos';
  let draftForm = {};

  try { cart = JSON.parse(localStorage.getItem('straitgate-cart') || '{}') || {}; } catch { cart = {}; }
  try {
    const stored = JSON.parse(localStorage.getItem('straitgate-cart-selected') || 'null');
    selected = new Set(Array.isArray(stored) && stored.length ? stored : Object.keys(cart));
  } catch {
    selected = new Set(Object.keys(cart));
  }
  try { draftForm = JSON.parse(sessionStorage.getItem('straitgate-checkout-draft') || '{}') || {}; } catch { draftForm = {}; }
  if (draftForm.state && STATES.includes(draftForm.state)) selectedState = draftForm.state;
  if (draftForm.deliveryMethod) deliveryMethod = draftForm.deliveryMethod;

  function activeItems() {
    const entries = Object.entries(cart).filter(([name, qty]) => Number(qty) > 0 && (selected.size ? selected.has(name) : true));
    return entries.map(([name, qty]) => {
      const product = products.find(p => p.name === name);
      const unitPrice = product ? Number(product.price) || 0 : 0;
      const quantity = Number(qty) || 1;
      return {
        id: product?.id || null,
        slug: product?.slug || '',
        name,
        category: product?.category || 'Shop product',
        image: product?.image || '',
        unitPrice,
        quantity,
        lineTotal: unitPrice * quantity
      };
    });
  }

  function shippingFee(items) {
    if (!items.length || deliveryMethod === 'pickup') return 0;
    if (selectedState === 'Lagos') return 25000;
    if (['Ogun', 'Oyo', 'Osun', 'Ondo', 'Ekiti'].includes(selectedState)) return 45000;
    return 65000;
  }

  function captureForm() {
    ['fullName', 'email', 'phone', 'city', 'address', 'landmark', 'notes'].forEach(id => {
      const el = byId(id);
      if (el) draftForm[id] = el.value;
    });
    draftForm.state = selectedState;
    draftForm.deliveryMethod = deliveryMethod;
    try { sessionStorage.setItem('straitgate-checkout-draft', JSON.stringify(draftForm)); } catch {}
  }

  function updateSummaryOnly() {
    const items = activeItems();
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const shipping = shippingFee(items);
    const total = subtotal + shipping;
    const shipEl = byId('summaryShipping');
    const totalEl = byId('summaryTotal');
    const btnTotalEl = byId('payBtnAmount');
    if (shipEl) shipEl.textContent = shipping === 0 ? 'Free (Workshop pickup)' : money(shipping);
    if (totalEl) totalEl.textContent = money(total);
    if (btnTotalEl) btnTotalEl.textContent = money(total);
    document.querySelectorAll('[data-delivery-method]').forEach(card => {
      const active = card.dataset.deliveryMethod === deliveryMethod;
      card.classList.toggle('active', active);
      card.setAttribute('aria-pressed', String(active));
    });
  }

  function render() {
    const root = byId('checkoutRoot');
    const items = activeItems();
    if (!items.length) {
      root.innerHTML = '<section class="card empty-box"><h2>No items selected for checkout</h2><p>Your cart is empty or no items were circled for checkout.</p><a class="empty-link" href="/straitgate-cart.html">Return to cart</a></section>';
      return;
    }

    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
    const shipping = shippingFee(items);
    const total = subtotal + shipping;

    const fullName = draftForm.fullName ?? account?.user?.name ?? account?.profile?.username ?? '';
    const email = draftForm.email ?? account?.user?.email ?? '';
    const phone = draftForm.phone ?? account?.profile?.phone ?? '';
    const city = draftForm.city ?? (selectedState === 'Lagos' ? 'Ikeja' : '');
    const address = draftForm.address ?? '';
    const landmark = draftForm.landmark ?? '';
    const notes = draftForm.notes ?? '';

    const itemRows = items.map(item => {
      const thumb = item.image
        ? '<img src="' + escape(item.image) + '" alt="' + escape(item.name) + '" loading="lazy">'
        : '<span>' + escape(item.name.slice(0, 1).toUpperCase()) + '</span>';
      return '<div class="order-item"><div class="order-thumb">' + thumb + '</div><div><p class="order-item-title">' + escape(item.name) + '</p><p class="order-item-meta">' + escape(item.category) + ' · Qty: ' + item.quantity + ' × ' + money(item.unitPrice) + '</p></div><div class="order-item-price">' + money(item.lineTotal) + '</div></div>';
    }).join('');

    root.innerHTML =
      '<form class="checkout-layout" id="checkoutForm" novalidate>' +
        '<div>' +
          '<section class="card" aria-label="Customer contact details">' +
            '<h2>1. Contact details <small>' + (account?.user ? 'Signed in as ' + escape(account.user.email) : '<a href="/straitgate-account.html" style="text-decoration:underline">Have an account? Sign in</a>') + '</small></h2>' +
            '<div class="form-grid">' +
              '<div class="full"><label for="fullName">Full name *</label><input id="fullName" name="fullName" autocomplete="name" required placeholder="e.g. Adewale Gospel" value="' + escape(fullName) + '"></div>' +
              '<div><label for="email">Email address (for receipt) *</label><input id="email" name="email" type="email" autocomplete="email" required placeholder="you@example.com" value="' + escape(email) + '"></div>' +
              '<div><label for="phone">Phone / WhatsApp number *</label><input id="phone" name="phone" type="tel" autocomplete="tel" required placeholder="+234 800 000 0000" value="' + escape(phone) + '"></div>' +
            '</div>' +
          '</section>' +

          '<section class="card" aria-label="Delivery method and address">' +
            '<h2>2. Delivery method &amp; address</h2>' +
            '<div class="delivery-options" role="group" aria-label="Choose delivery method" style="margin-bottom:16px">' +
              '<button type="button" class="delivery-option' + (deliveryMethod === 'doorstep' ? ' active' : '') + '" data-delivery-method="doorstep" aria-pressed="' + (deliveryMethod === 'doorstep') + '">' +
                '<div class="delivery-option-head"><span>Doorstep delivery</span><strong>' + (selectedState === 'Lagos' ? '₦25,000' : 'From ₦45,000') + '</strong></div>' +
                '<small>Delivered directly from our Lagos workshop to your site or residence.</small>' +
              '</button>' +
              '<button type="button" class="delivery-option' + (deliveryMethod === 'pickup' ? ' active' : '') + '" data-delivery-method="pickup" aria-pressed="' + (deliveryMethod === 'pickup') + '">' +
                '<div class="delivery-option-head"><span>Lagos workshop pickup</span><strong>Free</strong></div>' +
                '<small>Pick up directly from our Lagos workshop once your order is ready.</small>' +
              '</button>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div><label for="stateSelect">State *</label><select id="stateSelect" name="state">' + STATES.map(st => '<option value="' + escape(st) + '"' + (st === selectedState ? ' selected' : '') + '>' + escape(st) + '</option>').join('') + '</select></div>' +
              '<div><label for="city">City / LGA / Area *</label><input id="city" name="city" required placeholder="e.g. Lekki Phase 1, Ikeja, Surulere" value="' + escape(city) + '"></div>' +
              '<div class="full"><label for="address">Street address / Site location *</label><input id="address" name="address" autocomplete="street-address" required placeholder="House number, street name, estate" value="' + escape(address) + '"></div>' +
              '<div class="full"><label for="landmark">Nearest bus stop or landmark (optional)</label><input id="landmark" name="landmark" placeholder="Helps our delivery truck locate your site faster" value="' + escape(landmark) + '"></div>' +
              '<div class="full"><label for="notes">Delivery or installation notes (optional)</label><textarea id="notes" name="notes" placeholder="Gate opening side, preferred delivery day, or special instructions">' + escape(notes) + '</textarea></div>' +
            '</div>' +
          '</section>' +

          '<section class="card" aria-label="Payment method">' +
            '<h2>3. Payment method <small>Secured by Flutterwave</small></h2>' +
            '<div class="payment-badge">' +
              '<div class="flw-mark" aria-hidden="true">FLW</div>' +
              '<div><b>Flutterwave Secure Checkout (NGN)</b><small>Pay safely with your Nigerian debit card, instant bank transfer, USSD, or mobile money.</small></div>' +
            '</div>' +
            '<div class="payment-methods">' +
              '<span class="payment-pill">Card (Mastercard / Visa / Verve)</span>' +
              '<span class="payment-pill">Bank Transfer</span>' +
              '<span class="payment-pill">USSD</span>' +
              '<span class="payment-pill">Bank Account</span>' +
            '</div>' +
          '</section>' +
        '</div>' +

        '<aside class="card summary" aria-label="Order summary">' +
          '<h2>Order summary <small>' + totalQty + (totalQty === 1 ? ' item' : ' items') + '</small></h2>' +
          '<div class="order-items">' + itemRows + '</div>' +
          '<div class="summary-row"><span>Items subtotal</span><strong>' + money(subtotal) + '</strong></div>' +
          '<div class="summary-row muted"><span>Delivery (' + escape(selectedState) + ')</span><span id="summaryShipping">' + (shipping === 0 ? 'Free (Workshop pickup)' : money(shipping)) + '</span></div>' +
          '<div class="summary-row total"><span>Total to pay</span><strong id="summaryTotal">' + money(total) + '</strong></div>' +
          '<button class="pay-btn" id="payNowBtn" type="submit">Pay <span id="payBtnAmount">' + money(total) + '</span> with Flutterwave</button>' +
          '<div class="status-banner" id="checkoutStatus" role="status"></div>' +
          '<p class="security-note">Your order reference and total are verified server-side before launching Flutterwave.</p>' +
        '</aside>' +
      '</form>';
  }

  document.addEventListener('click', event => {
    const opt = event.target.closest('[data-delivery-method]');
    if (opt) {
      deliveryMethod = opt.dataset.deliveryMethod;
      captureForm();
      updateSummaryOnly();
    }
  });

  document.addEventListener('change', event => {
    if (event.target.id === 'stateSelect') {
      selectedState = event.target.value;
      captureForm();
      render();
    }
  });

  document.addEventListener('input', event => {
    if (event.target.closest('#checkoutForm')) captureForm();
  });

  document.addEventListener('submit', async event => {
    if (event.target.id !== 'checkoutForm') return;
    event.preventDefault();
    captureForm();
    const statusBox = byId('checkoutStatus');
    const showStatus = (msg, kind = 'error') => {
      if (!statusBox) return;
      statusBox.className = 'status-banner ' + kind;
      statusBox.textContent = msg;
    };

    const fullName = (byId('fullName')?.value || '').trim();
    const email = (byId('email')?.value || '').trim().toLowerCase();
    const phone = (byId('phone')?.value || '').trim();
    const city = (byId('city')?.value || '').trim();
    const address = (byId('address')?.value || '').trim();

    if (!fullName || fullName.length < 2) return showStatus('Enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return showStatus('Enter a valid email address for your payment receipt.');
    if (!/^\+?[0-9\s()-]{7,20}$/.test(phone)) return showStatus('Enter a valid phone or WhatsApp number.');
    if (deliveryMethod === 'doorstep' && (!city || !address)) return showStatus('Enter your delivery city/area and street address.');

    const items = activeItems();
    if (!items.length) return showStatus('Your checkout list is empty.');
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const shipping = shippingFee(items);
    const total = subtotal + shipping;

    const payload = {
      reference: 'SG-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7).toUpperCase(),
      customer: { fullName, email, phone },
      delivery: {
        method: deliveryMethod,
        state: selectedState,
        city,
        address,
        landmark: (byId('landmark')?.value || '').trim(),
        notes: (byId('notes')?.value || '').trim()
      },
      items: items.map(i => ({ productId: i.id, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice })),
      amounts: { subtotal, shipping, total, currency: 'NGN' }
    };

    try { sessionStorage.setItem('straitgate-pending-order', JSON.stringify(payload)); } catch {}

    const btn = byId('payNowBtn');
    if (btn) btn.disabled = true;
    showStatus('Preparing your order (' + payload.reference + ') for Flutterwave…', 'info');

    try {
      const response = await fetch('/api/checkout/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.status === 404) {
        showStatus('Order details validated (' + payload.reference + ' · ' + money(total) + '). Ready to connect Flutterwave API keys on the server.', 'info');
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error || 'Could not start Flutterwave payment.');
      if (data.paymentUrl) {
        location.href = data.paymentUrl;
        return;
      }
      showStatus(data.message || 'Order prepared for Flutterwave.', 'info');
    } catch (err) {
      showStatus(err.message || 'Could not reach checkout service.');
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  render();

  Promise.all([
    fetch('/api/products', { cache: 'no-store' }).then(r => r.ok ? r.json() : { products: [] }).catch(() => ({ products: [] })),
    fetch('/api/account/me', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
  ]).then(([prodData, accData]) => {
    if (Array.isArray(prodData?.products)) products = prodData.products;
    if (accData?.user) account = accData;
    render();
  });
})();
