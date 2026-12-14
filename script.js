const nav=document.getElementById('nav');
document.getElementById('menuBtn').addEventListener('click',()=>nav.classList.toggle('open'));

const depositSection = document.getElementById('deposit');
const depositForm = document.getElementById('depositForm');
const planAmount = document.getElementById('amount');
const depositResult = document.getElementById('formResult');

function updateDepositView() {
  const showDeposit = location.hash === '#deposit' && planAmount.value && !document.body.classList.contains('logged-out');
  depositSection.hidden = !showDeposit;
  if (showDeposit) {
    document.getElementById('depositHeading').focus({ preventScroll: true });
    depositSection.scrollIntoView({ block: 'start' });
  }
}

document.querySelectorAll('.choose').forEach(button => button.addEventListener('click', () => {
  if (document.body.classList.contains('logged-out')) return;
  planAmount.value = button.dataset.amount;
  depositResult.style.display = '';
  depositResult.textContent = '';
  nav.classList.remove('open');
  if (location.hash === '#deposit') {
    updateDepositView();
  } else {
    location.hash = 'deposit';
  }
}));
window.addEventListener('hashchange', updateDepositView);

depositForm.addEventListener('submit',e=>{
  e.preventDefault();
  const data={
    amount:document.getElementById('amount').value,
    method:document.getElementById('method').value,
    payer:document.getElementById('payer').value.trim(),
    reference:document.getElementById('reference').value.trim(),
    phone:document.getElementById('phone').value.trim()
  };
  depositResult.style.display='block';
  depositResult.textContent='Your payment request has not been sent or saved. Do not treat this form as proof of payment. Verify any payment directly in the authorized recipient account.';
});

const loginTab = document.getElementById('loginTab');
const signupTab = document.getElementById('signupTab');
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');
const authResult = document.getElementById('authResult');
const accountStatus = document.getElementById('accountStatus');
const logoutButton = document.getElementById('logoutButton');
const unavailable = 'The account service is temporarily unavailable. Please try again.';
let accountActionStarted = false;
let accountBusy = false;

function authMessage(message = '', error = false) {
  authResult.hidden = !message;
  authResult.dataset.error = String(error);
  authResult.textContent = message;
}

function showAuth(mode) {
  const login = mode === 'login';
  loginForm.hidden = !login;
  signupForm.hidden = login;
  loginTab.classList.toggle('active', login);
  signupTab.classList.toggle('active', !login);
  loginTab.setAttribute('aria-pressed', String(login));
  signupTab.setAttribute('aria-pressed', String(!login));
  authMessage();
}

function showAccount(user) {
  const signedIn = Boolean(user);
  document.body.classList.toggle('logged-out', !signedIn);
  if (!signedIn) {
    depositForm.reset();
    depositSection.hidden = true;
  }
  document.getElementById('authControls').hidden = signedIn;
  document.getElementById('accountIntro').hidden = signedIn;
  document.getElementById('accountHeading').textContent = signedIn ? 'Your account' : 'Login or create an account';
  accountStatus.textContent = signedIn ? `Signed in as ${user.name} (${user.phone})` : '';
  logoutButton.hidden = !signedIn;
}

async function api(url, body) {
  let response;
  try {
    response = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new Error(unavailable);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== 'object' || !('user' in data)) {
    throw new Error(data?.error || unavailable);
  }
  return data;
}

async function runAccountAction(button, path, body, form) {
  if (accountBusy) return;
  accountActionStarted = true;
  accountBusy = true;
  const label = button.textContent;
  button.disabled = true;
  loginTab.disabled = true;
  signupTab.disabled = true;
  button.textContent = button.dataset.pending;
  authMessage();
  try {
    const data = await api(path, body);
    form?.reset();
    showAccount(data.user);
    if (!data.user) {
      showAuth('login');
      document.getElementById('loginIdentity').focus();
    } else {
      logoutButton.focus();
    }
    authMessage(data.message);
  } catch (error) {
    authMessage(error.message, true);
  } finally {
    accountBusy = false;
    button.disabled = false;
    loginTab.disabled = false;
    signupTab.disabled = false;
    button.textContent = label;
  }
}

loginTab.addEventListener('click', () => showAuth('login'));
signupTab.addEventListener('click', () => showAuth('signup'));
loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  runAccountAction(loginForm.querySelector('button'), '/api/auth/login', {
    identity: document.getElementById('loginIdentity').value.trim(),
    password: document.getElementById('loginPassword').value,
  }, loginForm);
});
signupForm.addEventListener('submit', (event) => {
  event.preventDefault();
  runAccountAction(signupForm.querySelector('button'), '/api/auth/signup', {
    name: document.getElementById('signupName').value.trim(),
    email: document.getElementById('signupEmail').value.trim(),
    phone: document.getElementById('signupPhone').value.trim(),
    password: document.getElementById('signupPassword').value,
  }, signupForm);
});
logoutButton.addEventListener('click', () => runAccountAction(logoutButton, '/api/auth/logout', {}));
api('/api/me').then(({ user }) => {
  if (!accountActionStarted) showAccount(user);
}).catch(() => {
  if (!accountActionStarted) authMessage(unavailable, true);
});
