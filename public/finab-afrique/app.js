'use strict';
(() => {
  const form = document.querySelector('#demo-form');
  const steps = [...form.querySelectorAll('[data-step]')];
  const next = document.querySelector('#next');
  const previous = document.querySelector('#previous');
  const reset = document.querySelector('#reset');
  const error = document.querySelector('#form-error');
  const result = document.querySelector('#demo-result');
  const country = document.querySelector('#country');
  const other = document.querySelector('#other-country');
  const cvInput = document.querySelector('#cv');
  const cvStatus = document.querySelector('#cv-status');
  const nav = document.querySelector('#main-nav');
  const menu = document.querySelector('.menu-toggle');
  const fields = {
    lastName: 'last-name', firstName: 'first-name', country: 'country', otherCountry: 'other-country', city: 'city', whatsapp: 'whatsapp', email: 'email',
    referredPersonName: 'referred-person-name', referredPersonPhone: 'referred-person-phone',
    profession: 'profession', experience: 'experience', background: 'background',
    exploratory: 'exploratory', hours: 'hours', motivation: 'motivation', truth: 'truth', privacy: 'privacy', consent: 'consent'
  };
  let current = 0;
  let pending = false;
  let completed = false;
  let submissionId = null;
  let snapshot = null;
  let controller = null;
  let generation = 0;
  let collectionOpen = false;
  let privacyVersion = '';
  let configLoaded = false;
  let paymentSessionId = null;
  let configuredFeeCad = '';
  let paymentVerified = false;
  let cvUploadToken = null;
  let cvUploaded = false;
  const pendingDraftKey = 'finab-afrique-payment-draft';
  let hasPendingPaymentDraft = false;

  function syncCountry() {
    const needed = country.value === 'Autre pays africain';
    document.querySelector('#other-country-field').hidden = !needed;
    other.disabled = !needed;
    other.required = needed;
    if (!needed) { other.value = ''; other.setCustomValidity(''); }
  }
  function showStep(index, focus = true) {
    current = index;
    steps.forEach((step, i) => {
      step.hidden = i !== index;
      step.disabled = i !== index || !collectionOpen;
    });
    document.querySelectorAll('#steps-list li').forEach((item, i) => {
      if (i === index) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    document.querySelector('#step-counter').textContent = `ÉTAPE ${index + 1} SUR ${steps.length}`;
    document.querySelector('#progress').value = index + 1;
    previous.hidden = index === 0;
    next.textContent = index === steps.length - 1 ? (collectionOpen ? (paymentVerified ? 'Envoyer ma candidature' : (paymentSessionId ? 'Vérifier le paiement' : `Payer ${configuredFeeCad || '60,42'} $ CAD et envoyer`)) : 'Candidatures fermées') : 'Continuer →';
    next.disabled = !configLoaded || (index === steps.length - 1 && !collectionOpen);
    reset.disabled = false;
    error.hidden = true;
    result.hidden = true;
    if (focus) {
      steps[index].querySelector('legend').focus({ preventScroll: true });
      form.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }
  function validateCurrent() {
    const controls = [...steps[current].querySelectorAll('input, select, textarea')].filter(el => !el.disabled);
    controls.forEach(el => {
      if (el.required && ['text', 'textarea'].includes(el.type)) {
        el.setCustomValidity(el.value.trim() ? '' : 'Renseignez ce champ.');
      }

    });
    if (current === 0) {
      const referredPersonName = document.querySelector('#referred-person-name');
      const referredPersonPhone = document.querySelector('#referred-person-phone');
      const normalizedReferredPersonName = referredPersonName.value.trim();
      const normalizedReferredPersonPhone = referredPersonPhone.value.trim();
      const referralPhonePattern = /^\+[0-9][0-9 ()\-]{5,22}[0-9]$/;
      referredPersonName.setCustomValidity('');
      referredPersonPhone.setCustomValidity(
        normalizedReferredPersonPhone && !normalizedReferredPersonName
          ? 'Indiquez le nom de la personne recommandée.'
          : normalizedReferredPersonPhone && !referralPhonePattern.test(normalizedReferredPersonPhone)
            ? 'Saisissez un numéro avec indicatif international, par exemple +228 90 00 00 00.'
            : ''
      );
    }
    const invalid = controls.find(el => !el.checkValidity());
    if (!invalid) return true;
    invalid.setAttribute('aria-invalid', 'true');
    invalid.setAttribute('aria-describedby', [...new Set([...(invalid.getAttribute('aria-describedby') || '').split(' ').filter(Boolean), 'form-error'])].join(' '));
    error.textContent = 'Vérifiez les champs obligatoires et leur format avant de continuer.';
    error.hidden = false;
    invalid.focus();
    invalid.reportValidity();
    return false;
  }
  function clearDemo(focus = true) {
    generation += 1;
    controller?.abort();
    pending = false; completed = false; submissionId = null; snapshot = null; paymentSessionId = null; paymentVerified = false; cvUploadToken = null; cvUploaded = false;
    HTMLFormElement.prototype.reset.call(form);
    cvInput.disabled = false; cvStatus.textContent = 'Aucun fichier sélectionné.';
    form.querySelectorAll('input, select, textarea').forEach(el => {
      el.setCustomValidity(''); el.removeAttribute('aria-invalid');
    });
    result.textContent = '';
    previous.disabled = false;
    form.removeAttribute('aria-busy');
    syncCountry(); showStep(0, focus);
    if (!collectionOpen && configLoaded) {
      error.textContent = 'Le parcours de candidature n’est pas disponible actuellement. Vous pouvez consulter les étapes; aucune donnée ne sera envoyée.';
      error.hidden = false;
    } else {
      error.hidden = true;
    }
  }
  function collectFields() {
    return Object.fromEntries(Object.entries(fields).map(([name, id]) => {
      const el = document.getElementById(id);
      return [name, el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value.trim()];
    }));
  }
  async function sendTest() {
    if (pending || completed || !collectionOpen || !paymentVerified || !paymentSessionId) return;
    // Revalidate every section, not just the final declarations.
    for (let i = 0; i < steps.length; i += 1) {
      showStep(i, false);
      if (!validateCurrent()) { steps[i].scrollIntoView({ block: 'start' }); return; }
    }
    const data = collectFields();
    const serialized = JSON.stringify(data);
    if (snapshot !== serialized || !submissionId) {
      submissionId = crypto.randomUUID(); snapshot = serialized;
    }
    const id = submissionId;
    const token = generation;
    pending = true;
    next.disabled = true; previous.disabled = true; reset.disabled = true;
    steps[current].disabled = true;
    next.textContent = 'Envoi en cours…';
    form.setAttribute('aria-busy', 'true');
    error.hidden = true; result.hidden = true;
    controller = new AbortController();
    const timeout = setTimeout(() => controller?.abort(), 60000);
    try {
      const response = await fetch('/api/afrique/recrutement', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': id, ...(cvUploadToken ? { 'X-CV-Token': cvUploadToken } : {}) },
        body: JSON.stringify({ submissionId: id, ...data, paymentSessionId, website: document.querySelector('#website').value, privacyVersion }), credentials: 'omit',
        cache: 'no-store', redirect: 'error', signal: controller.signal
      });
      if (!response.ok || !(response.headers.get('content-type') || '').toLowerCase().includes('application/json')) throw new Error('unconfirmed');
      const body = await response.json();
      if (body.ok !== true || body.reference !== `FA27-${id}`) throw new Error('unconfirmed');
      if (token !== generation) return;
      completed = true;
      HTMLFormElement.prototype.reset.call(form);
      snapshot = null; submissionId = null; cvUploadToken = null; cvUploaded = false; cvInput.disabled = false; cvStatus.textContent = 'Aucun fichier sélectionné.';
      sessionStorage.removeItem(pendingDraftKey);
      hasPendingPaymentDraft = false;
      result.textContent = `Votre candidature a été enregistrée. Référence : ${body.reference}. Conservez cette référence. Cette confirmation ne garantit pas la réception du courriel ni votre sélection.`;
      result.hidden = false; result.focus();
    } catch (failure) {
      if (token !== generation) return;
      error.textContent = failure.name === 'AbortError'
        ? 'Délai de 60 secondes dépassé. Le résultat n’est pas confirmé. Réessayez sans modifier les champs : le même identifiant sera réutilisé.'
        : 'L’enregistrement n’est pas confirmé. Aucune réussite ne peut être annoncée. Réessayez sans modifier les champs : le paiement confirmé reste lié à cette candidature.';
      error.hidden = false;
    } finally {
      clearTimeout(timeout);
      if (token === generation) {
        pending = false; form.removeAttribute('aria-busy');
        next.disabled = completed; previous.disabled = completed; reset.disabled = false;
        steps[current].disabled = completed;
        next.textContent = completed ? 'Candidature enregistrée' : (paymentSessionId ? 'Réessayer l’envoi' : 'Réessayer le paiement');
      }
    }
  }
  function savePendingDraft(data, id, sessionId = paymentSessionId) {
    try {
      sessionStorage.setItem(pendingDraftKey, JSON.stringify({ submissionId: id, data, privacyVersion, sessionId: sessionId || '', cvToken: cvUploadToken || '', cvUploaded }));
      hasPendingPaymentDraft = true;
      return true;
    } catch { return false; }
  }
  function readPendingDraft() {
    try {
      const draft = JSON.parse(sessionStorage.getItem(pendingDraftKey) || 'null');
      return draft && typeof draft === 'object' && draft.data && typeof draft.data === 'object' ? draft : null;
    } catch { return null; }
  }
  function restorePendingDraft(draft) {
    if (!draft || draft.privacyVersion !== privacyVersion || typeof draft.submissionId !== 'string') return false;
    Object.entries(fields).forEach(([name, id]) => {
      const element = document.getElementById(id);
      if (!element || !(name in draft.data)) return;
      if (element.type === 'checkbox') element.checked = draft.data[name] === true;
      else element.value = String(draft.data[name] ?? '');
    });
    submissionId = draft.submissionId;
    cvUploadToken = /^[a-f0-9]{64}$/.test(String(draft.cvToken || '')) ? String(draft.cvToken) : null;
    cvUploaded = draft.cvUploaded === true && Boolean(cvUploadToken);
    cvInput.disabled = cvUploaded;
    cvStatus.textContent = cvUploaded ? 'Votre CV PDF a été déposé de façon sécurisée pour cette candidature.' : (cvUploadToken ? 'Le dépôt du CV doit être repris avec le même fichier.' : 'Aucun fichier sélectionné.');
    paymentSessionId = /^cs_(?:test|live)_[A-Za-z0-9]+$/.test(String(draft.sessionId || '')) ? String(draft.sessionId) : null;
    paymentVerified = false;
    hasPendingPaymentDraft = true;
    syncCountry();
    snapshot = JSON.stringify(collectFields());
    return true;
  }
  async function verifyReturnedPayment(sessionId, id) {
    const response = await fetch(`/api/afrique/recrutement/payment?sessionId=${encodeURIComponent(sessionId)}&submissionId=${encodeURIComponent(id)}`, {
      cache: 'no-store', credentials: 'omit', redirect: 'error'
    });
    if (!response.ok || !(response.headers.get('content-type') || '').toLowerCase().includes('application/json')) throw new Error('verification');
    const body = await response.json();
    return body.ok === true && body.paid === true && body.sessionId === sessionId && body.submissionId === id;
  }
  function makeCvToken() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    return [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
  }
  async function uploadSelectedCv(data, id) {
    const file = cvInput.files?.[0];
    if (!file || cvUploaded) return true;
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf') || file.size < 1 || file.size > 5 * 1024 * 1024) {
      cvStatus.textContent = 'Choisissez un fichier PDF valide de 5 Mio maximum.';
      error.textContent = cvStatus.textContent; error.hidden = false; return false;
    }
    cvUploadToken ||= makeCvToken();
    savePendingDraft(data, id, '');
    cvStatus.textContent = 'Dépôt sécurisé du CV en cours…';
    try {
      const response = await fetch(`/api/afrique/recrutement/cv?submissionId=${encodeURIComponent(id)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/pdf', 'Idempotency-Key': id, 'X-CV-Upload-Token': cvUploadToken },
        body: file, credentials: 'omit', cache: 'no-store', redirect: 'error'
      });
      if (!response.ok) throw new Error('upload');
      cvUploaded = true; cvInput.disabled = true;
      cvStatus.textContent = 'CV PDF déposé de façon sécurisée. Il sera joint après confirmation du paiement.';
      savePendingDraft(data, id, '');
      return true;
    } catch {
      cvStatus.textContent = 'Le dépôt du CV n’est pas confirmé. Réessayez avec le même fichier ou effacez le brouillon.';
      error.textContent = cvStatus.textContent; error.hidden = false; return false;
    }
  }
  function discardPendingCv() {
    if (!submissionId || !cvUploadToken) return;
    void fetch(`/api/afrique/recrutement/cv?submissionId=${encodeURIComponent(submissionId)}`, {
      method: 'DELETE', headers: { 'X-CV-Upload-Token': cvUploadToken }, credentials: 'omit', cache: 'no-store', redirect: 'error'
    }).catch(() => undefined);
  }
  async function startPayment() {
    if (pending || completed || !collectionOpen) return;
    for (let i = 0; i < steps.length; i += 1) {
      showStep(i, false);
      if (!validateCurrent()) { steps[i].scrollIntoView({ block: 'start' }); return; }
    }
    const data = collectFields();
    const serialized = JSON.stringify(data);
    if (hasPendingPaymentDraft && snapshot && snapshot !== serialized) {
      error.textContent = 'Les réponses ont changé depuis la création du paiement. Pour éviter un paiement en double, restaurez les réponses précédentes ou contactez FINAB avant toute nouvelle tentative.';
      error.hidden = false;
      return;
    }
    if (cvUploadToken && !cvUploaded && !cvInput.files?.length) {
      error.textContent = 'Le dépôt du CV n’est pas confirmé. Sélectionnez de nouveau le même PDF ou effacez ce brouillon avant de poursuivre.';
      error.hidden = false;
      return;
    }
    if (snapshot !== serialized || !submissionId) submissionId = crypto.randomUUID();
    snapshot = serialized;
    if (!savePendingDraft(data, submissionId)) {
      error.textContent = 'Le navigateur ne peut pas conserver temporairement votre formulaire pour revenir du paiement. Aucun paiement n’a été lancé.';
      error.hidden = false;
      return;
    }
    if (cvInput.files?.length && !cvUploaded) {
      pending = true; next.disabled = true; previous.disabled = true; reset.disabled = true;
      try { if (!(await uploadSelectedCv(data, submissionId))) return; }
      finally { pending = false; next.disabled = false; previous.disabled = false; reset.disabled = false; }
    }
    if (paymentVerified && paymentSessionId) {
      await sendTest();
      return;
    }
    if (paymentSessionId) {
      pending = true;
      next.disabled = true; previous.disabled = true; reset.disabled = true;
      form.setAttribute('aria-busy', 'true');
      try {
        if (await verifyReturnedPayment(paymentSessionId, submissionId)) {
          paymentVerified = true;
          pending = false; form.removeAttribute('aria-busy');
          await sendTest();
          return;
        }
        paymentSessionId = null; paymentVerified = false;
        savePendingDraft(data, submissionId, '');
      } catch {
        error.textContent = 'Vérification indisponible. Aucun nouveau paiement n’a été lancé. Réessayez pour vérifier le même paiement.';
        error.hidden = false;
        return;
      } finally {
        pending = false; form.removeAttribute('aria-busy');
        next.disabled = completed; previous.disabled = completed; reset.disabled = false;
        if (!completed) next.textContent = paymentVerified ? 'Réessayer l’envoi' : (paymentSessionId ? 'Vérifier le paiement' : 'Réessayer le paiement');
      }
    }
    pending = true;
    next.disabled = true; previous.disabled = true; reset.disabled = true;
    next.textContent = 'Préparation du paiement…';
    form.setAttribute('aria-busy', 'true');
    error.hidden = true;
    try {
      const response = await fetch('/api/afrique/recrutement/payment', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId }), credentials: 'omit', cache: 'no-store', redirect: 'error'
      });
      if (!response.ok) {
        let failureBody = {};
        try { failureBody = await response.json(); } catch { /* generic failure below */ }
        if (failureBody.code === 'PAIEMENT_A_VERIFIER') throw new Error('manual_review');
        throw new Error('checkout');
      }
      if (!(response.headers.get('content-type') || '').toLowerCase().includes('application/json')) throw new Error('checkout');
      const body = await response.json();
      if (body.ok !== true || !/^cs_(?:test|live)_[A-Za-z0-9]+$/.test(String(body.sessionId || ''))) throw new Error('checkout');
      paymentSessionId = String(body.sessionId);
      paymentVerified = false;
      savePendingDraft(data, submissionId, paymentSessionId);
      if (body.alreadyPaid === true) {
        if (!(await verifyReturnedPayment(paymentSessionId, submissionId))) throw new Error('verification');
        paymentVerified = true;
        pending = false; form.removeAttribute('aria-busy');
        await sendTest();
        return;
      }
      const checkout = new URL(String(body.url || ''));
      if (checkout.protocol !== 'https:' || checkout.hostname !== 'checkout.stripe.com') throw new Error('checkout');
      window.location.assign(checkout.toString());
    } catch (failure) {
      error.textContent = failure instanceof Error && failure.message === 'manual_review'
        ? 'Le statut du prestataire exige une vérification manuelle. Ne repayer pas; contactez FINAB avec votre reçu avant toute nouvelle tentative.'
        : 'Le paiement n’a pas pu être préparé. Aucun paiement n’est confirmé et votre candidature n’a pas été envoyée. Réessayez.';
      error.hidden = false;
      paymentSessionId = null; paymentVerified = false;
      savePendingDraft(data, submissionId, '');
    } finally {
      pending = false; form.removeAttribute('aria-busy');
      if (!completed) {
        next.disabled = false; previous.disabled = false; reset.disabled = false;
        next.textContent = paymentVerified ? 'Réessayer l’envoi' : (paymentSessionId ? 'Vérifier le paiement' : 'Réessayer le paiement');
      }
    }
  }
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', event => {
    if (typeof event.target.setCustomValidity === 'function') {
      event.target.setCustomValidity(''); event.target.removeAttribute('aria-invalid');
    }
    result.hidden = true;
  });
  cvInput.addEventListener('change', () => {
    const file = cvInput.files?.[0];
    cvStatus.textContent = file ? `${file.name} · ${(file.size / (1024 * 1024)).toFixed(2)} Mio` : (cvUploaded ? 'Votre CV PDF a été déposé de façon sécurisée pour cette candidature.' : 'Aucun fichier sélectionné.');
    error.hidden = true;
  });
  country.addEventListener('change', syncCountry);
  next.addEventListener('click', () => {
    if (pending || completed || !configLoaded) return;
    if (collectionOpen && !validateCurrent()) return;
    if (current < steps.length - 1) return showStep(current + 1);
    if (!collectionOpen) return;
    void startPayment();
  });
  previous.addEventListener('click', () => { if (!pending && !completed) showStep(Math.max(0, current - 1)); });
  reset.addEventListener('click', () => {
    if (pending) return;
    if (hasPendingPaymentDraft && !window.confirm('Effacer les réponses ? Un lien de paiement déjà créé peut rester actif et ce bouton ne peut pas l’annuler.')) return;
    discardPendingCv(); sessionStorage.removeItem(pendingDraftKey); hasPendingPaymentDraft = false; clearDemo();
  });
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open);
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false');
  }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); menu.focus();
    }
  });
  window.addEventListener('pagehide', () => clearDemo(false));
  window.addEventListener('pageshow', event => { if (event.persisted) void initialize(); });
  clearDemo(false);
  // Public navigation does not depend on localhost. Collection is fail-closed.
  async function initialize() {
    const policyNode = document.querySelector('#payment-policy');
    const countryPlaceholder = country.querySelector('option[value=""]')?.cloneNode(true);
    country.replaceChildren(...(countryPlaceholder ? [countryPlaceholder] : []));
    const countriesList = document.querySelector('#countries-list');
    if (countriesList) countriesList.replaceChildren();
    let config = null;
    let approvedCountries = [];
    try {
      const response = await fetch('/api/afrique/recrutement', {cache:'no-store', credentials:'omit', redirect:'error'});
      if (!response.ok || !(response.headers.get('content-type') || '').includes('application/json')) throw new Error('closed');
      config = await response.json();
      approvedCountries = Array.isArray(config.collectionCountries)
        ? [...new Set(config.collectionCountries.filter(name => typeof name === 'string' && name.trim()).map(name => name.trim()))]
        : [];
      collectionOpen = config.open === true && config.paymentReady === true && approvedCountries.length > 0
        && typeof config.notice === 'string' && config.notice.trim().length > 0
        && typeof config.privacyVersion === 'string' && config.privacyVersion.length > 0
        && typeof config.paymentTerms === 'string' && config.paymentTerms.trim().length > 0
        && typeof config.paymentTermsVersion === 'string' && config.paymentTermsVersion.length > 0;
      privacyVersion = collectionOpen ? config.privacyVersion : '';
      if (collectionOpen) {
        document.querySelector('#privacy-notice').textContent = config.notice;
        document.querySelector('#consent-notice').textContent = config.notice;
        document.querySelector('#notice-version').textContent = `Version de la notice : ${privacyVersion}`;
        if (policyNode) policyNode.textContent = `${config.paymentTerms} (version ${config.paymentTermsVersion}).`;
        const publishedTerms = document.querySelector('#public-fee-conditions');
        const feeFaq = document.querySelector('#fee-faq');
        if (publishedTerms) publishedTerms.textContent = config.paymentTerms;
        if (feeFaq) feeFaq.textContent = config.paymentTerms;
        approvedCountries.forEach(name => {
          const option = document.createElement('option');
          option.value = name; option.textContent = name;
          country.append(option);
        });
        if (countriesList) countriesList.replaceChildren(...approvedCountries.map(name => {
          const item = document.createElement('li'); item.textContent = name; return item;
        }));
      }
    } catch { collectionOpen = false; }
    const amountCad = config && /^\d+\.\d{2}$/.test(String(config.feeCad)) ? String(config.feeCad).replace('.', ',') : '60,42';
    configuredFeeCad = amountCad;
    const amountXof = config && Number(config.feeXof) === 25000 ? Number(config.feeXof).toLocaleString('fr-FR') : '25 000';
    const cadNode = document.querySelector('#fee-cad');
    const xofNode = document.querySelector('#fee-xof');
    const cadStepNode = document.querySelector('#fee-cad-step');
    const xofStepNode = document.querySelector('#fee-xof-step');
    const rateNode = document.querySelector('#fee-rate');
    const rateStepNode = document.querySelector('#fee-rate-step');
    const feeOpenStatus = document.querySelector('#fee-open-status');
    const conditionsTitle = document.querySelector('#fee-conditions-title');
    const heroLead = document.querySelector('#hero-lead');
    const inlineStatus = document.querySelector('#inline-status');
    const countryFooterStatus = document.querySelector('#country-footer-status');
    const sidebarAvailability = document.querySelector('#sidebar-availability');
    const principlesFeeState = document.querySelector('#principles-fee-state');
    const publicFeeConditions = document.querySelector('#public-fee-conditions');
    const feeFaq = document.querySelector('#fee-faq');
    const statusText = config
      ? 'Le parcours de candidature n’est pas disponible actuellement. Aucune candidature ne peut être transmise pour le moment.'
      : 'Impossible de vérifier les conditions actuelles. Le formulaire reste verrouillé et aucune donnée ne sera envoyée.';
    if (cadNode) cadNode.textContent = `${amountCad} $ CAD`;
    if (xofNode) xofNode.textContent = `${amountXof} F CFA`;
    if (cadStepNode) cadStepNode.textContent = `${amountCad} $ CAD`;
    if (xofStepNode) xofStepNode.textContent = `${amountXof} F CFA`;
    if (feeOpenStatus) feeOpenStatus.textContent = collectionOpen
      ? 'Les candidatures sont ouvertes; les conditions précisent le paiement requis avant l’envoi.'
      : statusText;
    if (conditionsTitle) conditionsTitle.textContent = collectionOpen
      ? `Conditions approuvées · version ${config.paymentTermsVersion}`
      : config ? 'Parcours de candidature temporairement indisponible' : 'Vérification des conditions du parcours';
    if (heroLead) heroLead.textContent = collectionOpen
      ? 'Les candidatures sont ouvertes. Consultez les conditions, la notice de confidentialité et les pays admissibles avant de commencer votre parcours.'
      : statusText;
    if (inlineStatus) inlineStatus.textContent = collectionOpen
      ? 'Les candidatures sont ouvertes. Les conditions et les pays admissibles sont affichés dans ce parcours.'
      : statusText;
    if (countryFooterStatus) countryFooterStatus.textContent = collectionOpen
      ? `Candidatures ouvertes dans les pays suivants : ${approvedCountries.join(', ')}.`
      : statusText;
    if (sidebarAvailability) sidebarAvailability.textContent = collectionOpen
      ? 'Le formulaire est ouvert. Consultez les conditions et la notice avant de poursuivre.'
      : statusText;
    if (principlesFeeState) principlesFeeState.textContent = collectionOpen
      ? 'Conditions affichées avant le paiement'
      : 'Consultez l’état actuel du formulaire ci-dessus';
    if (rateNode) rateNode.textContent = collectionOpen
      ? `Montant de référence : ${amountXof} XOF; le débit Stripe est fixe en CAD à ${amountCad} $. Les frais éventuels de la banque peuvent varier.`
      : statusText;
    if (rateStepNode) rateStepNode.textContent = collectionOpen
      ? `Référence métier : ${amountXof} XOF. Le montant débité reste fixe en CAD à ${amountCad} $, sans conversion dynamique par Stripe.`
      : statusText;
    if (!collectionOpen) {
      if (publicFeeConditions) publicFeeConditions.textContent = statusText;
      if (feeFaq) feeFaq.textContent = statusText;
      if (policyNode) policyNode.textContent = statusText;
      document.querySelector('#privacy-notice').textContent = config
        ? 'Le parcours n’est pas disponible actuellement. La notice de confidentialité applicable sera présentée avant toute collecte.'
        : 'Impossible de charger la notice de confidentialité. Aucune donnée ne sera envoyée.';
      document.querySelector('#consent-notice').textContent = document.querySelector('#privacy-notice').textContent;
    }
    configLoaded = true;
    document.querySelector('#availability').textContent = collectionOpen
      ? 'Candidatures ouvertes · frais d’étude obligatoires avant envoi'
      : config ? 'Parcours temporairement indisponible' : 'État des candidatures non vérifié';
    document.querySelector('#demo-warning').textContent = collectionOpen
      ? `Frais obligatoires d’étude de dossier : ${amountCad} $ CAD (${amountXof} F CFA). Vos réponses restent temporairement dans ce navigateur et ne sont transmises à FINAB qu’après confirmation du paiement Stripe côté serveur. Le paiement ne garantit ni sélection ni recrutement.`
      : statusText;
    clearDemo(false);
    const params = new URLSearchParams(location.search);
    const isReturn = params.get('payment') === 'return';
    const isCancel = params.get('payment') === 'cancel';
    const draft = readPendingDraft();
    if (!collectionOpen) return;
    if (!draft) {
      if (isReturn) {
        error.textContent = 'Retour de paiement reçu, mais le brouillon de candidature est introuvable dans cette session. Ne repayer pas : contactez FINAB avec votre reçu.';
        error.hidden = false;
        clearPaymentQuery();
      }
      return;
    }
    if (!restorePendingDraft(draft)) {
      error.textContent = 'Le brouillon ne correspond plus à la notice de confidentialité active. Ne repayer pas; contactez FINAB avant toute nouvelle tentative.';
      error.hidden = false;
      return;
    }
    showStep(steps.length - 1, false);
    const callbackId = params.get('id') || params.get('sessionId') || params.get('session_id') || paymentSessionId;
    const callbackSubmission = params.get('submissionId');
    if (isReturn && callbackSubmission && callbackSubmission !== submissionId) {
      error.textContent = 'La référence de paiement ne correspond pas à ce brouillon. Ne repayer pas; contactez FINAB.';
      error.hidden = false;
      clearPaymentQuery();
      return;
    }
    if (isReturn && /^cs_(?:test|live)_[A-Za-z0-9]+$/.test(String(callbackId || ''))) {
      paymentSessionId = String(callbackId);
      paymentVerified = false;
      savePendingDraft(collectFields(), submissionId, paymentSessionId);
    }
    if (isCancel) {
      clearPaymentQuery();
      error.textContent = 'Paiement annulé : aucun montant n’a été débité. Vos réponses sont conservées; appuyez sur le bouton pour reprendre le paiement.';
      error.hidden = false;
      return;
    }
    if (paymentSessionId) {
      try {
        const paid = await verifyReturnedPayment(paymentSessionId, submissionId);
        clearPaymentQuery();
        if (paid) {
          paymentVerified = true;
          await sendTest();
          return;
        }
        error.textContent = 'Le prestataire ne confirme pas encore le paiement. Aucun statut du navigateur n’est accepté comme preuve. Si vous avez payé, ne payez pas une seconde fois; appuyez sur le bouton pour revérifier.';
        error.hidden = false;
      } catch {
        error.textContent = 'La vérification du paiement est momentanément indisponible. Ne repayer pas; appuyez sur le bouton pour revérifier.';
        error.hidden = false;
      }
    }
  }
  function clearPaymentQuery() {
    const clean = new URL(location.href);
    ['payment','id','sessionId','session_id','status','submissionId'].forEach(key => clean.searchParams.delete(key));
    history.replaceState({}, '', `${clean.pathname}${clean.search}${clean.hash}`);
  }
  void initialize();
})();
