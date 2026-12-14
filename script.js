const nav=document.getElementById('nav');
document.getElementById('menuBtn').addEventListener('click',()=>nav.classList.toggle('open'));
document.querySelectorAll('.choose').forEach(btn=>btn.addEventListener('click',()=>{
  document.getElementById('amount').value=btn.dataset.amount;
  location.hash='deposit';
}));
document.getElementById('depositForm').addEventListener('submit',e=>{
  e.preventDefault();
  const data={
    amount:document.getElementById('amount').value,
    method:document.getElementById('method').value,
    payer:document.getElementById('payer').value.trim(),
    reference:document.getElementById('reference').value.trim(),
    phone:document.getElementById('phone').value.trim()
  };
  const result=document.getElementById('formResult');
  result.style.display='block';
  result.textContent='Your payment request has not been sent or saved. Do not treat this form as proof of payment. Verify any payment directly in the authorized recipient account.';
});

const loginTab=document.getElementById('loginTab'), signupTab=document.getElementById('signupTab');
const loginForm=document.getElementById('loginForm'), signupForm=document.getElementById('signupForm');
const authResult=document.getElementById('authResult'), accountStatus=document.getElementById('accountStatus');
const logoutButton=document.getElementById('logoutButton');
function showAuth(mode){const login=mode==='login';loginForm.hidden=!login;signupForm.hidden=login;loginTab.classList.toggle('active',login);signupTab.classList.toggle('active',!login);loginTab.setAttribute('aria-selected',String(login));signupTab.setAttribute('aria-selected',String(!login));authResult.style.display='none';}
loginTab.addEventListener('click',()=>showAuth('login')); signupTab.addEventListener('click',()=>showAuth('signup'));
function authMessage(message,error=false){authResult.style.display='block';authResult.textContent=message;authResult.style.background=error?'#fff0ef':'#eaf5ed';authResult.style.color=error?'#9a2921':'#176b3c';}
async function api(url,body){const r=await fetch(url,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin'});const d=await r.json().catch(()=>({error:'Unexpected server response'}));if(!r.ok)throw new Error(d.error||'Request failed');return d;}
loginForm.addEventListener('submit',async e=>{e.preventDefault();try{const d=await api('/api/auth/login',{identity:document.getElementById('loginIdentity').value.trim(),password:document.getElementById('loginPassword').value});loginForm.reset();authMessage(d.message);await refreshAccount();}catch(err){authMessage(err.message,true);}});
signupForm.addEventListener('submit',async e=>{e.preventDefault();try{const d=await api('/api/auth/signup',{name:document.getElementById('signupName').value.trim(),email:document.getElementById('signupEmail').value.trim(),phone:document.getElementById('signupPhone').value.trim(),password:document.getElementById('signupPassword').value});signupForm.reset();authMessage(d.message);await refreshAccount();}catch(err){authMessage(err.message,true);}});
async function refreshAccount(){try{const d=await api('/api/me');const signedIn=!!d.user;document.body.classList.toggle('logged-out',!signedIn);accountStatus.textContent=signedIn?'Signed in as '+d.user.name+' ('+d.user.phone+')':'Create an account or log in to continue.';logoutButton.hidden=!signedIn;if(!signedIn)showAuth('signup');}catch(e){document.body.classList.add('logged-out');accountStatus.textContent='Account service is unavailable. Please try again when the server is running.';logoutButton.hidden=true;}}
logoutButton.addEventListener('click',async()=>{try{const d=await api('/api/auth/logout',{});authMessage(d.message);await refreshAccount();}catch(e){authMessage(e.message,true);}});
refreshAccount();
