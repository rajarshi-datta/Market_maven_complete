import { useEffect, useState } from 'react';
import { Box, Button, Flex, HStack, Input, Select, Text, VStack, Badge, Avatar, Divider, Progress, Table, Thead, Tbody, Tr, Th, Td, TableContainer, useToast } from '@chakra-ui/react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, BarChart, Bar, Cell, LineChart, Line } from 'recharts';
import { Activity, ArrowDownRight, ArrowUpRight, Bookmark, BrainCircuit, ChartNoAxesCombined, ChevronDown, Clock3, Compass, LayoutDashboard, Menu, Plus, Search, ShieldCheck, Sparkles, TrendingUp, Wallet, X } from 'lucide-react';

function NavItem({ icon: Icon, label, active, onClick }) {
  return <button className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}><Icon size={17}/><span>{label}</span>{label === 'AI Suggestions' && <span className="nav-dot"/>}</button>;
}
function MetricCard({ label, value, change, positive, icon: Icon, note }) {
  return <Box className="metric-card"><Flex justify="space-between" align="start"><Text className="eyebrow">{label}</Text><Box className="metric-icon"><Icon size={18}/></Box></Flex><Text className="metric-value">{value}</Text><HStack spacing={2} mt={2}><span className={`change ${positive ? 'positive' : 'negative'}`}>{positive ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>} {change}</span><Text className="muted tiny">{note}</Text></HStack></Box>;
}

export default function App() {
  const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';
  const [page, setPage] = useState('Overview');
  const [ticker, setTicker] = useState('RELIANCE');
  const [horizon, setHorizon] = useState('7');
  const [watchlist, setWatchlist] = useState([]);
  const [watchInput, setWatchInput] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [email, setEmail] = useState(() => localStorage.getItem('marketMavenEmail') || '');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [registerFirstName, setRegisterFirstName] = useState('');
  const [registerLastName, setRegisterLastName] = useState('');
  const [profileName, setProfileName] = useState(() => localStorage.getItem('marketMavenProfileName') || 'Rajarshi Datta');
  const [profileImage, setProfileImage] = useState(() => localStorage.getItem('marketMavenProfileImage') || '');
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [token, setToken] = useState(() => localStorage.getItem('marketMavenToken') || '');
  const [loginLoading, setLoginLoading] = useState(false);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastData, setForecastData] = useState(null);
  const [apiError, setApiError] = useState('');
  const [marketOverview, setMarketOverview] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [reports, setReports] = useState([]);
  const [selectedReportTicker, setSelectedReportTicker] = useState('');
  const [sentimentData, setSentimentData] = useState(null);
  const [reportForecast, setReportForecast] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const toast = useToast();
  const isOverview = page === 'Overview';

  const authorizedFetch = async (path, options = {}) => {
    if (!token) throw new Error('Please sign in first.');
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`);
    return data;
  };

  const loadProfile = async () => {
    const user = await authorizedFetch('/users/me');
    const savedName = (user.full_name || '').trim();
    const fallbackName = (user.email || localStorage.getItem('marketMavenEmail') || '').split('@')[0];
    const name = savedName || fallbackName || 'Market Maven User';
    setProfileName(name);
    localStorage.setItem('marketMavenProfileName', name);
  };

  const loadWatchlist = async () => {
    const data = await authorizedFetch('/watchlist');
    setWatchlist(data.map(item => item.ticker));
  };

  const loadMarketOverview = async () => {
    const data = await authorizedFetch('/stocks/market-overview');
    setMarketOverview(data);
  };

  const loadSuggestions = async () => {
    const data = await authorizedFetch('/stocks/suggest');
    setSuggestions(Array.isArray(data) ? data : []);
  };

  const loadReports = async () => {
    const data = await authorizedFetch('/stocks/reports');
    setReports(Array.isArray(data.history) ? data.history : []);
  };

  const refreshReportsData = async () => {
    setDataLoading(true);
    try {
      const results = await Promise.allSettled([loadWatchlist(), loadReports()]);
      const failures = results
        .map((result, index) => result.status === 'rejected'
          ? `${index === 0 ? 'Watchlist' : 'Suggestion history'}: ${result.reason.message}`
          : null)
        .filter(Boolean);
      setApiError(failures.join(' | '));
    } finally {
      setDataLoading(false);
    }
  };

  const refreshDashboardData = async () => {
    setDataLoading(true);
    const tasks = [
      ['profile', loadProfile],
      ['watchlist', loadWatchlist],
      ['market overview', loadMarketOverview],
      ['suggestions', loadSuggestions],
      ['reports', loadReports],
    ];
    const results = await Promise.allSettled(tasks.map(([, task]) => task()));
    const failed = results.map((result, index) => result.status === 'rejected' ? `${tasks[index][0]}: ${result.reason.message}` : null).filter(Boolean);
    if (failed.length) {
      setApiError(failed.join(' | '));
    } else {
      setApiError('');
    }
    setDataLoading(false);
  };

  const addWatch = async (symbol) => {
    const normalized = symbol.trim().toUpperCase();
    if (!normalized) return;
    if (watchlist.includes(normalized)) {
      toast({ title: `${normalized} is already in your watchlist`, status: 'info', duration: 1800 });
      return;
    }
    try {
      await authorizedFetch(`/watchlist/${encodeURIComponent(normalized)}`, { method: 'POST' });
      setWatchlist(current => [...current, normalized]);
      setWatchInput('');
      toast({ title: `${normalized} added to watchlist`, status: 'success', duration: 1800 });
    } catch (error) {
      toast({ title: 'Could not add ticker', description: error.message, status: 'error', duration: 3000 });
    }
  };

  const removeWatch = async (symbol) => {
    try {
      await authorizedFetch(`/watchlist/${encodeURIComponent(symbol)}`, { method: 'DELETE' });
      setWatchlist(current => current.filter(item => item !== symbol));
      toast({ title: `${symbol} removed from watchlist`, status: 'success', duration: 1800 });
    } catch (error) {
      toast({ title: 'Could not remove ticker', description: error.message, status: 'error', duration: 3000 });
    }
  };

  const login = async () => {
    if (!email || !password) {
      setApiError('Please enter your email and password.');
      return;
    }
    setLoginLoading(true);
    setApiError('');
    try {
      const formData = new URLSearchParams();
      formData.append('username', email);
      formData.append('password', password);
      const response = await fetch(`${API_BASE}/auth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Login failed. Check your credentials.');
      localStorage.setItem('marketMavenToken', data.access_token);
      localStorage.setItem('marketMavenEmail', email.trim().toLowerCase());
      setToken(data.access_token);
      toast({ title: 'Login successful', description: 'Loading your Market Maven data.', status: 'success' });
    } catch (error) {
      setApiError(error.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const register = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const firstName = registerFirstName.trim();
    const lastName = registerLastName.trim();
    const fullName = `${firstName} ${lastName}`.trim();

    if (!firstName || !lastName || !cleanEmail || !password || !registerConfirmPassword) {
      setApiError('Please enter your first name, last name, email and password.');
      return;
    }
    if (password.length < 8) {
      setApiError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== registerConfirmPassword) {
      setApiError('Passwords do not match.');
      return;
    }

    setLoginLoading(true);
    setApiError('');
    try {
      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Account creation failed.');

      // Clear stale profile details from the previously signed-in account.
      localStorage.removeItem('marketMavenProfileName');
      localStorage.removeItem('marketMavenProfileImage');
      setProfileImage('');

      const formData = new URLSearchParams();
      formData.append('username', cleanEmail);
      formData.append('password', password);
      const loginResponse = await fetch(`${API_BASE}/auth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
      });
      const loginData = await loginResponse.json();
      if (!loginResponse.ok) {
        throw new Error(loginData.detail || 'Account created, but automatic sign-in failed. Please sign in.');
      }

      // Registration accepts email/password. Save the user's full name
      // immediately using the existing authenticated profile-update endpoint.
      const profileResponse = await fetch(`${API_BASE}/users/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          Authorization: `Bearer ${loginData.access_token}`,
        },
        body: JSON.stringify({ full_name: fullName }),
      });
      const profileData = await profileResponse.json().catch(() => ({}));
      if (!profileResponse.ok) {
        throw new Error(profileData.detail || 'Account created, but the profile name could not be saved. Sign in and update it from Profile.');
      }

      localStorage.setItem('marketMavenToken', loginData.access_token);
      localStorage.setItem('marketMavenEmail', cleanEmail);
      localStorage.setItem('marketMavenProfileName', fullName);
      setEmail(cleanEmail);
      setProfileName(fullName);
      setPassword('');
      setRegisterConfirmPassword('');
      setRegisterFirstName('');
      setRegisterLastName('');
      setAuthMode('login');
      setToken(loginData.access_token);
      toast({ title: `Welcome, ${firstName}!`, description: 'Your new account is ready.', status: 'success' });
    } catch (error) {
      setApiError(error.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('marketMavenToken');
    localStorage.removeItem('marketMavenEmail');
    localStorage.removeItem('marketMavenProfileName');
    localStorage.removeItem('marketMavenProfileImage');
    setProfileName('Guest');
    setProfileImage('');
    setEmail('');
    setToken('');
    setWatchlist([]);
    setSuggestions([]);
    setReports([]);
    setMarketOverview(null);
    setForecastData(null);
    setSentimentData(null);
    setReportForecast(null);
    setSelectedReportTicker('');
    setProfileOpen(false);
    setApiError('');
    toast({ title: 'Logged out', status: 'success', duration: 1800 });
  };

  const saveProfile = async () => {
    if (!profileName.trim()) {
      toast({ title: 'Please enter a display name.', status: 'warning' });
      return;
    }
    setProfileSaving(true);
    try {
      await authorizedFetch('/users/me', {
        method: 'PUT',
        body: JSON.stringify({ full_name: profileName.trim() }),
      });
      localStorage.setItem('marketMavenProfileName', profileName.trim());
      toast({ title: 'Profile name updated', status: 'success' });
      setProfileOpen(false);
    } catch (error) {
      toast({ title: 'Could not update profile', description: error.message, status: 'error' });
    } finally {
      setProfileSaving(false);
    }
  };

  const uploadProfileImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Please choose an image file.', status: 'warning' });
      event.target.value = '';
      return;
    }
    // Accept larger source images, then resize/compress before storing in localStorage.
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: 'Choose an image smaller than 10 MB.', description: 'Large images may take longer to process.', status: 'warning' });
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => toast({ title: 'Could not read this image.', status: 'error' });
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => toast({ title: 'This image could not be opened.', status: 'error' });
      image.onload = () => {
        const maxDimension = 1200;
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          toast({ title: 'Image processing is unavailable in this browser.', status: 'error' });
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (!blob) {
            toast({ title: 'Could not compress this image.', status: 'error' });
            return;
          }
          const compressedReader = new FileReader();
          compressedReader.onerror = () => toast({ title: 'Could not save this image.', status: 'error' });
          compressedReader.onload = () => {
            const imageData = String(compressedReader.result || '');
            try {
              localStorage.setItem('marketMavenProfileImage', imageData);
              setProfileImage(imageData);
              toast({ title: 'Profile picture updated', description: 'Image optimized and saved in this browser.', status: 'success' });
            } catch {
              toast({ title: 'Image is still too large to store', description: 'Try a smaller image file.', status: 'error' });
            }
          };
          compressedReader.readAsDataURL(blob);
        }, 'image/jpeg', 0.82);
      };
      image.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };



  useEffect(() => {
    if (token) refreshDashboardData();
  }, [token]);

  const runForecast = async (symbol = ticker) => {
    if (!token) {
      setApiError('Please log in before generating a forecast.');
      return;
    }
    const cleanTicker = symbol.trim().toUpperCase();
    if (!cleanTicker) {
      setApiError('Please enter a stock ticker.');
      return;
    }
    setForecastLoading(true);
    setForecastData(null);
    setApiError('');
    try {
      const data = await authorizedFetch(`/stocks/forecast/${encodeURIComponent(cleanTicker)}?horizon=${horizon}`);
      setForecastData(data);
      setTicker(cleanTicker);
    } catch (error) {
      setApiError(error.message);
    } finally {
      setForecastLoading(false);
    }
  };

  const openStockReport = async (symbol) => {
    setSelectedReportTicker(symbol);
    setSentimentData(null);
    setReportForecast(null);
    setDataLoading(true);
    try {
      const [sentimentResult, forecastResult] = await Promise.allSettled([
        authorizedFetch(`/stocks/sentiment/${encodeURIComponent(symbol)}`),
        authorizedFetch(`/stocks/forecast/${encodeURIComponent(symbol)}?horizon=7`),
      ]);
      if (sentimentResult.status === 'fulfilled') setSentimentData(sentimentResult.value);
      else setApiError(`Sentiment: ${sentimentResult.reason.message}`);
      if (forecastResult.status === 'fulfilled') setReportForecast(forecastResult.value);
      else setApiError(`Forecast: ${forecastResult.reason.message}`);
    } finally {
      setDataLoading(false);
    }
  };

  const sidebar = <>
    <div className="brand"><div className="brand-mark">♉</div><div><div className="brand-name">MARKET<span>MAVEN</span></div><div className="brand-sub">INTELLIGENCE PLATFORM</div></div></div>
    <div className="workspace-label">WORKSPACE</div>
    <NavItem icon={LayoutDashboard} label="Overview" active={page==='Overview'} onClick={()=>{setPage('Overview');setMobileOpen(false)}}/>
    <NavItem icon={ChartNoAxesCombined} label="Forecasting" active={page==='Forecasting'} onClick={()=>{setPage('Forecasting');setMobileOpen(false)}}/>
    <NavItem icon={Sparkles} label="AI Suggestions" active={page==='AI Suggestions'} onClick={()=>{setPage('AI Suggestions');setMobileOpen(false)}}/>
    <NavItem icon={Bookmark} label="Watchlist" active={page==='Watchlist'} onClick={()=>{setPage('Watchlist');setMobileOpen(false)}}/>
    <NavItem icon={Activity} label="Reports" active={page==='Reports'} onClick={()=>{setPage('Reports');setMobileOpen(false)}}/>
    <div className="sidebar-bottom">{token ? <button className="profile profile-clickable" onClick={()=>setProfileOpen(true)} aria-label="Open profile settings"><Avatar size="sm" name={profileName} src={profileImage || undefined} bg="#c99a45" color="#10131b"/><div className="profile-copy"><b>{profileName}</b><span>Profile & account</span></div><ChevronDown size={15} color="#8792a5"/></button> : <button className="profile profile-clickable" onClick={()=>setPage("Forecasting")} aria-label="Sign in"><Avatar size="sm" name="Guest" bg="#344258" color="#eef2f8"/><div className="profile-copy"><b>Guest</b><span>Sign in to your account</span></div></button>}</div>
  </>;

  return <div className="app-shell">
    <aside className="sidebar">{sidebar}</aside>
    {mobileOpen && <div className="mobile-overlay" onClick={()=>setMobileOpen(false)}><aside className="mobile-sidebar" onClick={e=>e.stopPropagation()}><button className="close-mobile" onClick={()=>setMobileOpen(false)}><X/></button>{sidebar}</aside></div>}
    <main className="main-area">
      <header className="topbar"><HStack spacing={3}><button className="mobile-menu" onClick={()=>setMobileOpen(true)}><Menu/></button><div className="breadcrumb">Workspace <span>/</span> <b>{page}</b></div></HStack><HStack spacing={3}><div className="market-status"><span/> MARKET SESSION <b>{token ? 'CONNECTED' : 'OFFLINE'}</b></div>{token && <button className="top-avatar top-avatar-button" onClick={()=>setProfileOpen(true)} aria-label="Open profile">{profileImage ? <img src={profileImage} alt="Profile"/> : (profileName.split(/\s+/).map(part=>part[0]).join('').slice(0,2).toUpperCase() || 'RD')}</button>}</HStack></header>
      <div className="content-wrap">
        <Flex className="page-heading" justify="space-between" align={{base:'start',md:'center'}} gap={4} wrap="wrap"><Box><div className="date-line"><span className="gold-line"/> MARKET MAVEN / {page.toUpperCase()}</div><h1>{isOverview ? 'Market overview' : page}</h1><Text className="muted">{isOverview ? 'Your daily snapshot of the markets and model intelligence.' : page==='Forecasting' ? 'Explore stock price predictions across multiple ML models.' : page==='AI Suggestions' ? 'Discover data-driven opportunities from your forecasting models.' : page==='Watchlist' ? 'Keep your selected stocks in one place.' : 'Review model performance and historical insights.'}</Text></Box><HStack><Button className="date-button" leftIcon={<Clock3 size={15}/>} variant="outline">Today <ChevronDown size={14}/></Button><Button className="gold-button" leftIcon={<Plus size={16}/>} onClick={()=>setPage('Forecasting')}>New forecast</Button></HStack></Flex>

        {isOverview && <>
          {!token ? <section className="panel empty-forecast"><div className="empty-icon"><ShieldCheck size={28}/></div><b>Sign in to load your market dashboard</b><span>Market overview, suggestions, watchlist and reports are available after authentication.</span></section> : <>
            <div className="market-strip"><div className="strip-label"><span className="live-dot"/> MARKET PULSE</div>{(marketOverview?.indices || []).map(index => <div className="strip-item" key={index.name}><span>{index.name}</span><b>{Number(index.price).toLocaleString('en-IN',{maximumFractionDigits:2})}</b><em className={index.percent_change < 0 ? 'negative-text' : ''}>{index.percent_change > 0 ? '+' : ''}{Number(index.percent_change).toFixed(2)}%</em></div>)}</div>
            <div className="metric-grid">
              {(marketOverview?.indices || []).slice(0,3).map(index => <MetricCard key={index.name} label={index.name} value={Number(index.price).toLocaleString('en-IN',{maximumFractionDigits:2})} change={`${index.percent_change > 0 ? '+' : ''}${Number(index.percent_change).toFixed(2)}%`} positive={index.percent_change >= 0} note="API market data" icon={TrendingUp}/>)}
              <MetricCard label="ACTIVE WATCHLIST" value={String(watchlist.length).padStart(2,'0')} change={`${watchlist.length} stocks`} positive note="Your saved tickers" icon={Bookmark}/>
            </div>
            <div className="dashboard-grid">
              <section className="panel chart-panel"><div className="panel-head"><div><div className="panel-title">Market overview</div><div className="panel-sub">Index values returned by your market API</div></div></div>
                {(marketOverview?.indices || []).length ? <div className="api-index-list">{marketOverview.indices.map(index => <div className="api-index-row" key={index.name}><span>{index.name}</span><b>{Number(index.price).toLocaleString('en-IN',{maximumFractionDigits:2})}</b><span className={index.percent_change >= 0 ? 'positive-text' : 'negative-text'}>{index.change > 0 ? '+' : ''}{Number(index.change).toFixed(2)} ({index.percent_change > 0 ? '+' : ''}{Number(index.percent_change).toFixed(2)}%)</span></div>)}</div> : <div className="empty-forecast">Market data is not available from the API.</div>}
              </section>
              <section className="panel movers-panel"><div className="panel-head"><div><div className="panel-title">Market movers</div><div className="panel-sub">Returned by market overview API</div></div></div>
                {[...(marketOverview?.movers?.gainers || []), ...(marketOverview?.movers?.losers || [])].map(m => <div className="mover-row" key={m.ticker}><div className="ticker-avatar">{m.ticker.slice(0,1)}</div><div className="mover-name"><b>{m.ticker}</b><span>Market mover</span></div><div className="mover-price"><b>{Number(m.price).toLocaleString('en-IN',{maximumFractionDigits:2})}</b><span className={m.percent_change >= 0 ? 'positive-text' : 'negative-text'}>{m.percent_change > 0 ? '+' : ''}{Number(m.percent_change).toFixed(2)}%</span></div></div>)}
                {!(marketOverview?.movers?.gainers?.length || marketOverview?.movers?.losers?.length) && <div className="empty-forecast">No market movers returned.</div>}
              </section>
            </div>
            <section className="panel"><div className="panel-head"><div><div className="panel-title">AI-powered suggestions</div><div className="panel-sub">Live results from your suggestions endpoint</div></div><button className="text-link" onClick={()=>setPage('AI Suggestions')}>Explore all</button></div>
              {suggestions.length ? <div className="suggestion-list">{suggestions.slice(0,4).map(s=><div className="suggestion-row" key={s.ticker}><div className="suggestion-symbol">{s.ticker.slice(0,1)}</div><div className="suggestion-info"><b>{s.ticker}</b><span>Rank #{s.rank} · {s.forecast_details?.best_model || 'Model unavailable'}</span></div><div className="growth">{Number(s.suggestion_metrics?.predicted_growth_percent || 0).toFixed(2)}%<span>Pred. growth</span></div></div>)}</div> : <div className="empty-forecast">No suggestions returned by the API.</div>}
            </section>
          </>}
        </>}
      {page === 'Forecasting' && (
        <section className="forecast-page">
          <div className="panel forecast-panel">
            <div className="forecast-heading">
              <div>
                <div className="panel-title">Generate a stock forecast</div>
                <div className="panel-sub">Run your selected forecasting models against recent market data.</div>
              </div>
              {token && <Badge colorScheme="green" className="auth-badge">API CONNECTED</Badge>}
            </div>

            {!token ? (
              <div className="login-panel">
                <div className="login-copy">
                  <div className="login-icon"><ShieldCheck size={22}/></div>
                  <div><b>Connect to Market Maven</b><p>Sign in with the account registered in the FastAPI backend.</p></div>
                </div>
                <div className="login-fields">
                  <div className="auth-mode-switch">
                    <button type="button" className={authMode === 'login' ? 'auth-mode-active' : ''} onClick={() => { setAuthMode('login'); setApiError(''); }}>Sign in</button>
                    <button type="button" className={authMode === 'register' ? 'auth-mode-active' : ''} onClick={() => { setAuthMode('register'); setApiError(''); }}>Create account</button>
                  </div>
                  {authMode === 'register' && <>
                    <label htmlFor="register-first-name">FIRST NAME</label>
                    <Input id="register-first-name" value={registerFirstName} onChange={e => setRegisterFirstName(e.target.value)} placeholder="First name" autoComplete="given-name"/>
                    <label htmlFor="register-last-name">LAST NAME</label>
                    <Input id="register-last-name" value={registerLastName} onChange={e => setRegisterLastName(e.target.value)} placeholder="Last name" autoComplete="family-name"/>
                  </>}
                  <label htmlFor="api-email">EMAIL ADDRESS</label>
                  <Input id="api-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="username"/>
                  <label htmlFor="api-password">PASSWORD</label>
                  <Input id="api-password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={authMode === 'register' ? 'Create a password (at least 8 characters)' : 'Your password'} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}/>
                  {authMode === 'register' && <>
                    <label htmlFor="api-confirm-password">CONFIRM PASSWORD</label>
                    <Input id="api-confirm-password" type="password" value={registerConfirmPassword} onChange={e => setRegisterConfirmPassword(e.target.value)} placeholder="Enter your password again" autoComplete="new-password"/>
                    <Button className="gold-button login-button" onClick={register} isLoading={loginLoading} loadingText="Creating account...">Create account</Button>
                  </>}
                  {authMode === 'login' && <Button className="gold-button login-button" onClick={login} isLoading={loginLoading} loadingText="Signing in...">Sign in to continue</Button>}
                </div>
              </div>
            ) : (
              <div className="forecast-controls">
                <div className="field-group">
                  <label htmlFor="forecast-ticker">STOCK TICKER</label>
                  <Input id="forecast-ticker" value={ticker} onChange={e => setTicker(e.target.value.toUpperCase())} placeholder="e.g. AAPL"/>
                </div>
                <div className="field-group">
                  <label htmlFor="forecast-horizon">FORECAST HORIZON</label>
                  <Select id="forecast-horizon" value={horizon} onChange={e => setHorizon(e.target.value)}>
                    <option value="5">5 days</option><option value="7">7 days</option><option value="15">15 days</option><option value="30">30 days</option>
                  </Select>
                </div>
                <Button className="gold-button forecast-submit" onClick={() => runForecast()} isLoading={forecastLoading} loadingText="Analysing..." leftIcon={<Sparkles size={16}/>}>Generate forecast</Button>
              </div>
            )}
            {apiError && <div className="api-error" role="alert">{apiError}</div>}
          </div>

          {forecastLoading && <div className="panel forecast-progress"><div className="loading-orbit"><Activity size={20}/></div><b>Analysing {ticker || 'stock'}...</b><span>Running the forecasting models. This may take a little while.</span></div>}

          {forecastData && (
            <div className="forecast-results">
              <div className="forecast-summary-grid">
                <div className="panel result-stat"><span>STOCK</span><strong>{forecastData.ticker}</strong><small>Selected instrument</small></div>
                <div className="panel result-stat"><span>CURRENT PRICE</span><strong>${Number(forecastData.current_price).toFixed(2)}</strong><small>Latest available close</small></div>
                <div className="panel result-stat"><span>BEST MODEL</span><strong className="best-model-value">{forecastData.best_model || 'Unavailable'}</strong><small>Lowest RMSE among successful models</small></div>
              </div>

              <section className="panel forecast-chart-panel">
                <div className="panel-head"><div><div className="panel-title">Predicted prices</div><div className="panel-sub">{forecastData.horizon}-day forecast · model output</div></div><Badge className="best-badge">MODEL COMPARISON</Badge></div>
                <div className="forecast-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={Array.from({length: Math.max(0, ...Object.values(forecastData.results || {}).map(r => r.predictions?.length || 0))}, (_, i) => {
                      const point = {day: `Day ${i + 1}`};
                      Object.entries(forecastData.results || {}).forEach(([name, result]) => {
                        if (result.status === 'success' && result.predictions?.[i] != null) point[name.toUpperCase()] = Number(result.predictions[i]);
                      });
                      return point;
                    })} margin={{top:12,right:18,left:0,bottom:4}}>
                      <CartesianGrid stroke="#263244" strokeDasharray="3 5" vertical={false}/>
                      <XAxis dataKey="day" tick={{fill:'#8996aa',fontSize:10}} axisLine={false} tickLine={false}/>
                      <YAxis tick={{fill:'#8996aa',fontSize:10}} axisLine={false} tickLine={false} domain={['auto','auto']} tickFormatter={v => `$${Number(v).toFixed(0)}`}/>
                      <Tooltip contentStyle={{background:'#111b2a',border:'1px solid #344258',borderRadius:9,color:'#eef2f8'}} formatter={v => [`$${Number(v).toFixed(2)}`, '']}/>
                      <Line type="monotone" dataKey="ARIMA" stroke="#8aa5d6" strokeWidth={2} dot={false} connectNulls/>
                      <Line type="monotone" dataKey="SARIMA" stroke="#bd91e8" strokeWidth={2} dot={false} connectNulls/>
                      <Line type="monotone" dataKey="PROPHET" stroke="#d5a64d" strokeWidth={2.5} dot={false} connectNulls/>
                      <Line type="monotone" dataKey="LSTM" stroke="#62c5a0" strokeWidth={2} dot={false} connectNulls/>
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="forecast-legend"><span><i className="legend-arima"/>ARIMA</span><span><i className="legend-sarima"/>SARIMA</span><span><i className="legend-prophet"/>PROPHET</span><span><i className="legend-lstm"/>LSTM</span></div>
              </section>

              <section className="model-results-section">
                <div className="section-heading"><div className="panel-title">Model results</div><div className="panel-sub">Performance and predictions returned by the API</div></div>
                <div className="model-results-grid">
                  {Object.entries(forecastData.results || {}).map(([name, result]) => (
                    <article className={`model-result-card ${result.status === 'success' ? 'model-ok' : 'model-failed'}`} key={name}>
                      <div className="model-card-top"><div className="model-name">{name.toUpperCase()}</div><Badge colorScheme={result.status === 'success' ? 'green' : 'red'}>{result.status === 'success' ? 'SUCCESS' : 'FAILED'}</Badge></div>
                      {result.status === 'success' ? <>
                        <div className="model-metrics">
                          <div><span>RMSE</span><b>{result.rmse != null ? Number(result.rmse).toFixed(4) : 'N/A'}</b></div>
                          <div><span>LAST PREDICTION</span><b>${result.last_pred != null ? Number(result.last_pred).toFixed(2) : 'N/A'}</b></div>
                        </div>
                        <div className="prediction-values">{(result.predictions || []).map((value, index) => <span key={index}>D{index + 1} <b>${Number(value).toFixed(2)}</b></span>)}</div>
                      </> : <p className="model-error">{result.error_message || 'This model could not generate a prediction.'}</p>}
                    </article>
                  ))}
                </div>
              </section>
            </div>
          )}
        </section>
      )}
      {page==='AI Suggestions' && <section className="panel"><div className="panel-head"><div><div className="panel-title">AI stock suggestions</div><div className="panel-sub">Forecast-based suggestions from your backend</div></div><Badge className="best-badge">API DATA</Badge></div>
        {!token ? <div className="empty-forecast">Sign in to load suggestions.</div> : suggestions.length === 0 ? <div className="empty-forecast">{dataLoading ? 'Loading suggestions…' : 'No suggestions returned by the API.'}</div> : <TableContainer><Table variant="simple" size="md"><Thead><Tr><Th color="#8793a7">RANK / STOCK</Th><Th color="#8793a7">CURRENT PRICE</Th><Th color="#8793a7">PREDICTED PRICE</Th><Th color="#8793a7">PREDICTED GROWTH</Th><Th color="#8793a7">BEST MODEL</Th><Th color="#8793a7">ACTION</Th></Tr></Thead><Tbody>{suggestions.map(s=><Tr key={s.ticker}><Td><b>#{s.rank} {s.ticker}</b></Td><Td>{Number(s.current_price).toFixed(2)}</Td><Td>{Number(s.forecast_details?.predicted_price).toFixed(2)}</Td><Td><span className={s.suggestion_metrics?.predicted_growth_percent >= 0 ? 'positive-text' : 'negative-text'}>{Number(s.suggestion_metrics?.predicted_growth_percent).toFixed(2)}%</span></Td><Td>{s.forecast_details?.best_model || '—'}</Td><Td><Button size="xs" className="outline-gold" onClick={()=>addWatch(s.ticker)} isDisabled={watchlist.includes(s.ticker)}> {watchlist.includes(s.ticker) ? 'Added' : 'Add to watchlist'}</Button></Td></Tr>)}</Tbody></Table></TableContainer>}
      </section>}
        {page==='Watchlist' && <section className="panel"><div className="panel-head"><div><div className="panel-title">Your watchlist</div><div className="panel-sub">Tickers saved to your account</div></div></div>
          {!token ? <div className="empty-forecast">Sign in to view your watchlist.</div> : <>
            <div className="watchlist-add"><Input value={watchInput} onChange={e=>setWatchInput(e.target.value.toUpperCase())} placeholder="Enter ticker, e.g. INFY" onKeyDown={e=>e.key==='Enter' && addWatch(watchInput)}/><Button className="gold-button" leftIcon={<Plus size={15}/>} onClick={()=>addWatch(watchInput)}>Add ticker</Button></div>
            {watchlist.length===0 ? <div className="empty-forecast">Your watchlist is empty. Add a ticker above.</div> : <TableContainer><Table variant="simple"><Thead><Tr><Th color="#8793a7">TICKER</Th><Th color="#8793a7">STATUS</Th><Th color="#8793a7">DETAILS</Th><Th color="#8793a7">ACTION</Th></Tr></Thead><Tbody>{watchlist.map(t=><Tr key={t}><Td><b>{t}</b></Td><Td><Badge colorScheme="green">SAVED</Badge></Td><Td><Button size="xs" className="outline-gold" onClick={()=>{setPage('Reports');openStockReport(t)}}>View analysis</Button></Td><Td><Button size="xs" variant="ghost" colorScheme="red" onClick={()=>removeWatch(t)}>Remove</Button></Td></Tr>)}</Tbody></Table></TableContainer>}
          </>}
        </section>}
        {page==='Reports' && <section className="panel">
          <div className="panel-head">
            <div>
              <div className="panel-title">Reports & stock analysis</div>
              <div className="panel-sub">Analysis for every ticker saved in your watchlist</div>
            </div>
            <Button size="sm" className="outline-gold" onClick={refreshReportsData} isLoading={dataLoading}>Refresh</Button>
          </div>
          {!token ? <div className="empty-forecast">Sign in to view your reports.</div> : <>
            <div className="report-detail-block">
              <b>Your watchlist reports</b>
              <span>Select a ticker to load its latest sentiment and forecasting results from the existing backend.</span>
              {watchlist.length === 0
                ? <div className="empty-forecast">Your watchlist is empty. Add stocks in the Watchlist section, then return here to analyse them.</div>
                : <TableContainer><Table variant="simple"><Thead><Tr><Th color="#8793a7">TICKER</Th><Th color="#8793a7">STATUS</Th><Th color="#8793a7">ANALYSIS</Th></Tr></Thead><Tbody>{watchlist.map(symbol=><Tr key={symbol}><Td><b>{symbol}</b></Td><Td><Badge colorScheme="green">IN WATCHLIST</Badge></Td><Td><Button size="xs" className="outline-gold" onClick={()=>openStockReport(symbol)} isLoading={dataLoading && selectedReportTicker===symbol}>View analysis</Button></Td></Tr>)}</Tbody></Table></TableContainer>}
            </div>
            <Divider borderColor="#293548" my={5}/>
            <div className="report-detail-block">
              <b>Historical suggestion performance</b>
              <span>Past AI suggestions returned by your existing reports endpoint. This history is separate from your watchlist.</span>
              {reports.length > 0
                ? <TableContainer><Table variant="simple"><Thead><Tr><Th color="#8793a7">DATE</Th><Th color="#8793a7">TICKER</Th><Th color="#8793a7">PRICE AT SUGGESTION</Th><Th color="#8793a7">CURRENT PRICE</Th><Th color="#8793a7">PERFORMANCE</Th><Th color="#8793a7">ANALYSIS</Th></Tr></Thead><Tbody>{reports.map((r,i)=><Tr key={`${r.ticker}-${r.date_suggested}-${i}`}><Td>{r.date_suggested}</Td><Td><b>{r.ticker}</b></Td><Td>{r.price_at_suggestion != null ? Number(r.price_at_suggestion).toFixed(2) : '—'}</Td><Td>{r.current_price != null ? Number(r.current_price).toFixed(2) : '—'}</Td><Td><span className={Number(r.performance_percent) >= 0 ? 'positive-text' : 'negative-text'}>{r.performance_percent != null ? `${Number(r.performance_percent).toFixed(2)}%` : '—'}</span></Td><Td><Button size="xs" className="outline-gold" onClick={()=>openStockReport(r.ticker)}>Open report</Button></Td></Tr>)}</Tbody></Table></TableContainer>
                : <div className="empty-forecast">No historical AI suggestion records are available yet. Your watchlist reports above are still available.</div>}
            </div>
            {selectedReportTicker && <div className="stock-report-detail">
              <div className="panel-head"><div><div className="panel-title">{selectedReportTicker} · Stock analysis</div><div className="panel-sub">Live sentiment and forecast results from existing backend endpoints</div></div><Button size="xs" variant="ghost" onClick={()=>{setSelectedReportTicker('');setSentimentData(null);setReportForecast(null)}}>Close</Button></div>
              {dataLoading && <Text className="muted">Loading stock analysis…</Text>}
              {!dataLoading && !sentimentData && !reportForecast && <div className="empty-forecast">No analysis data could be loaded for {selectedReportTicker}. Check the backend logs and refresh.</div>}
              {sentimentData && <div className="report-detail-block"><b>Sentiment: {sentimentData.overall_sentiment || 'Unavailable'}</b><span>Score: {sentimentData.score != null ? Number(sentimentData.score).toFixed(3) : 'Unavailable'}</span>{sentimentData.headlines?.map((h,i)=><div className="headline-row" key={`${h.title}-${i}`}><span>{h.title}</span><Badge>{h.sentiment}</Badge></div>)}</div>}
              {reportForecast && <div className="report-detail-block"><b>Forecast summary</b><span>Current price: {reportForecast.current_price != null ? Number(reportForecast.current_price).toFixed(2) : 'Unavailable'} · Best model: {reportForecast.best_model || 'Unavailable'}</span><div className="report-model-list">{Object.entries(reportForecast.results || {}).map(([model,result])=><div key={model}><b>{model.toUpperCase()}</b><span>{result.status === 'success' ? `RMSE ${result.rmse ?? 'N/A'} · Last prediction ${result.last_pred ?? 'N/A'}` : (result.error_message || 'Failed')}</span></div>)}</div></div>}
            </div>}
          </>}
        </section>}
        {page==='Settings' && <section className="panel"><div className="empty-forecast"><div className="empty-icon"><Settings size={28}/></div><b>Settings</b><span>Account settings are not exposed as editable controls in the current frontend.</span></div></section>}
        {token && profileOpen && <div className="profile-modal-backdrop" onClick={()=>setProfileOpen(false)}>
          <section className="profile-modal panel" role="dialog" aria-modal="true" aria-label="Profile settings" onClick={event=>event.stopPropagation()}>
            <div className="panel-head"><div><div className="panel-title">Your profile</div><div className="panel-sub">Manage your display name, picture and account access.</div></div><Button size="xs" variant="ghost" onClick={()=>setProfileOpen(false)}><X size={16}/></Button></div>
            <div className="profile-edit-avatar"><Avatar size="xl" name={profileName} src={profileImage || undefined} bg="#c99a45" color="#10131b"/><div><b>{profileName}</b><label className="profile-upload-label" htmlFor="profile-image-upload">Upload profile picture</label><input id="profile-image-upload" type="file" accept="image/*" onChange={uploadProfileImage}/><small>Images up to 10 MB accepted; automatically resized and compressed. Stored in this browser.</small></div></div>
            <label className="profile-field-label" htmlFor="profile-display-name">DISPLAY NAME</label>
            <Input id="profile-display-name" value={profileName} onChange={event=>setProfileName(event.target.value)} placeholder="Your name"/>
            <Divider borderColor="#293548"/>
            <div className="profile-logout-row"><div><b>Sign out</b><small>Clear this browser's saved login session.</small></div><Button colorScheme="red" variant="outline" size="sm" onClick={logout}>Log out</Button></div>
          </section>
        </div>}
        <footer className="footer"><span>© 2026 Market Maven</span><span><span className="footer-dot"/> Live API data where connected · Historical chart data is not provided by current API</span></footer>
      </div>
    </main>
  </div>;
}
