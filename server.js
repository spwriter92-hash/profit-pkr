
const express=require('express'), session=require('express-session'), bcrypt=require('bcryptjs');
const SQLiteStore=require('connect-sqlite3')(session), helmet=require('helmet'), rateLimit=require('express-rate-limit');
const sqlite3=require('sqlite3').verbose(), path=require('path'), fs=require('fs');
const app=express(), PORT=Number(process.env.PORT||3000), production=process.env.NODE_ENV==='production';
if(production&&!process.env.SESSION_SECRET) throw new Error('Set SESSION_SECRET before production deployment.');
app.disable('x-powered-by'); if(production) app.set('trust proxy',1);
app.use(helmet({contentSecurityPolicy:false})); app.use(express.json({limit:'12kb'}));
const dir=path.join(__dirname,'data'); fs.mkdirSync(dir,{recursive:true});
const db=new sqlite3.Database(path.join(dir,'profitpkr.sqlite'));
db.run(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,email TEXT UNIQUE COLLATE NOCASE,phone TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
const secret=process.env.SESSION_SECRET||'local-only-change-this-secret-before-deploying';
app.use(session({store:new SQLiteStore({db:'sessions.sqlite',dir,concurrentDB:true}),name:'profitpkr.sid',secret,resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:'strict',secure:production,maxAge:604800000}}));
app.use('/api/auth',rateLimit({windowMs:900000,limit:10,standardHeaders:true,legacyHeaders:false,message:{error:'Too many attempts. Wait 15 minutes and try again.'}}));
const get=(sql,p=[])=>new Promise((ok,no)=>db.get(sql,p,(e,r)=>e?no(e):ok(r)));
const run=(sql,p=[])=>new Promise((ok,no)=>db.run(sql,p,function(e){e?no(e):ok(this)}));
const clean=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
app.use('/api',(req,res,next)=>{const o=req.get('origin');if(o&&o!==`${req.protocol}://${req.get('host')}`)return res.status(403).json({error:'Request origin rejected.'});next();});
app.post('/api/auth/signup',async(req,res)=>{try{
 const name=clean(req.body.name,80),email=clean(req.body.email,160).toLowerCase()||null,phone=clean(req.body.phone,24).replace(/[\\s-]/g,''),password=typeof req.body.password==='string'?req.body.password:'';
 if(name.length<2)return res.status(400).json({error:'Enter your full name.'});
 if(!/^\\+?[0-9]{10,15}$/.test(phone))return res.status(400).json({error:'Enter a valid phone number.'});
 if(email&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))return res.status(400).json({error:'Enter a valid email address.'});
 if(password.length<10||password.length>72)return res.status(400).json({error:'Password must be 10–72 characters.'});
 const hash=await bcrypt.hash(password,12);await run('INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)',[name,email,phone,hash]);
 const u=await get('SELECT id,name,phone FROM users WHERE phone=?',[phone]);req.session.userId=u.id;res.status(201).json({message:'Account created. You are signed in.',user:u});
 }catch(e){if(String(e.message).includes('UNIQUE'))return res.status(409).json({error:'Phone number or email already registered.'});console.error(e);res.status(500).json({error:'Could not create account.'});}});
app.post('/api/auth/login',async(req,res)=>{try{
 const identity=clean(req.body.identity,160),password=typeof req.body.password==='string'?req.body.password:'';
 if(!identity||!password)return res.status(400).json({error:'Enter phone/email and password.'});
 const u=await get('SELECT * FROM users WHERE phone=? OR email=? COLLATE NOCASE',[identity.replace(/[\\s-]/g,''),identity]);
 if(!u||!(await bcrypt.compare(password,u.password_hash)))return res.status(401).json({error:'Incorrect login details.'});
 req.session.regenerate(err=>{if(err)return res.status(500).json({error:'Could not start session.'});req.session.userId=u.id;req.session.save(err2=>{if(err2)return res.status(500).json({error:'Could not save session.'});res.json({message:'Login successful.',user:{id:u.id,name:u.name,phone:u.phone}});});});
 }catch(e){console.error(e);res.status(500).json({error:'Login failed.'});}});
app.get('/api/me',async(req,res)=>{if(!req.session.userId)return res.json({user:null});const u=await get('SELECT id,name,phone FROM users WHERE id=?',[req.session.userId]);if(!u){req.session.destroy(()=>{});return res.json({user:null});}res.json({user:u});});
app.post('/api/auth/logout',(req,res)=>req.session.destroy(e=>{if(e)return res.status(500).json({error:'Could not log out.'});res.clearCookie('profitpkr.sid',{httpOnly:true,sameSite:'strict',secure:production});res.json({message:'Logged out.'});}));
app.use(express.static(__dirname));app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.listen(PORT,()=>console.log('ProfitPKR server listening on '+PORT));
