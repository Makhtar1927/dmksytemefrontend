import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Loader2, Lock, Mail, ArrowRight, UserPlus } from 'lucide-react';
import { getApiUrl } from '../utils/apiUrl';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  // Pré-réveil silencieux du backend Render dès l'ouverture de /login (max 1x / 5 min)
  useEffect(() => {
    try {
      const key = 'dmk_backend_warmup_ts';
      const last = Number(sessionStorage.getItem(key) || '0');
      const now = Date.now();
      if (now - last < 5 * 60 * 1000) return;
      sessionStorage.setItem(key, String(now));
    } catch {
      // Ignore sessionStorage errors
    }
    fetch(`${getApiUrl()}/health`, { method: 'GET', mode: 'cors', keepalive: true }).catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    // Précharger le tableau de bord admin en parallèle de l'authentification
    void import('./Dashboard').catch(() => {});

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        throw authError;
      }

      // Check member status in database
      if (authData.user?.email) {
        const { data: member } = await supabase
          .from('members')
          .select('status')
          .ilike('email', authData.user.email.trim())
          .maybeSingle();

        if (member && (member.status === 'En attente' || member.status === 'Inactif')) {
          await supabase.auth.signOut();
          setError(member.status === 'En attente'
            ? 'Votre compte est en attente d\'activation par l\'administrateur. Veuillez patienter.'
            : 'Votre compte a été désactivé par l\'administrateur.');
          setLoading(false);
          return;
        }
      }

      // Redirect to dashboard or previous URL
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message === 'Invalid login credentials' 
        ? 'Email ou mot de passe incorrect.' 
        : (err.message || 'Une erreur est survenue lors de la connexion.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden font-sans">
      {/* Background decoration - Gradient Orbs (optimisé GPU mobile/Safari) */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-primary/25 to-blue-500/10 blur-3xl"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-tl from-purple-500/20 to-primary/10 blur-3xl"></div>
      </div>

      <div className="relative z-10 w-full max-w-[420px] max-h-[95vh] overflow-y-auto custom-scrollbar p-10 bg-card/70 dark:bg-card/40 border border-white/20 dark:border-white/10 rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] dark:shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)]">
        
        {/* Logo & Header */}
        <div className="text-center mb-8">
          <div className="w-24 h-24 mx-auto mb-6 relative group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary to-blue-600 rounded-[1.5rem] blur-xl opacity-40 group-hover:opacity-60 transition-opacity duration-500"></div>
            <img 
              src="/icon.png" 
              alt="DMK Logo" 
              className="w-full h-full object-cover rounded-[1.5rem] relative z-10 shadow-lg ring-1 ring-white/20 dark:ring-white/10 bg-white"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://placehold.co/200x200/2563eb/white?text=DMK';
              }}
            />
          </div>
          <h1 className="text-4xl font-extrabold text-foreground tracking-tight mb-2">DMK</h1>
          <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Portail Administrateur</p>
        </div>

        {error && (
          <div className="bg-red-500/10 text-red-600 dark:text-red-400 p-4 rounded-xl text-sm mb-6 border border-red-500/20 font-medium flex items-center">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 mr-2.5 shrink-0"></div>
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-5">
          <div className="space-y-1.5">
            <label className="text-sm font-bold text-foreground/80 ml-1">Adresse Email</label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors">
                <Mail size={18} strokeWidth={2.5} />
              </div>
              <input 
                type="email" 
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@dmk.com"
                className="w-full pl-11 pr-4 py-3.5 bg-background/50 border border-border/50 rounded-2xl text-foreground font-medium focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all placeholder:text-muted-foreground/50 hover:bg-background/80"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between ml-1">
              <label className="text-sm font-bold text-foreground/80">Mot de Passe</label>
            </div>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors">
                <Lock size={18} strokeWidth={2.5} />
              </div>
              <input 
                type="password" 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3.5 bg-background/50 border border-border/50 rounded-2xl text-foreground font-medium focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all placeholder:text-muted-foreground/50 hover:bg-background/80"
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-gradient-to-r from-primary to-blue-600 text-white py-4 rounded-2xl font-extrabold flex items-center justify-center hover:shadow-lg hover:shadow-primary/25 transition-all active:scale-[0.98] disabled:opacity-70 mt-6 group"
          >
            {loading ? (
              <Loader2 className="animate-spin w-5 h-5" />
            ) : (
              <>
                Se connecter
                <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" strokeWidth={2.5} />
              </>
            )}
          </button>
        </form>

        {/* Option S'inscrire */}
        <div className="mt-6 pt-6 border-t border-border/40 text-center">
          <p className="text-sm font-semibold text-muted-foreground">
            Pas encore de compte ?{' '}
            <Link 
              to="/register" 
              className="inline-flex items-center font-extrabold text-primary hover:underline transition-all ml-1"
            >
              <UserPlus size={16} className="mr-1" />
              S'inscrire
            </Link>
          </p>
        </div>

        <div className="mt-8 text-center">
          <p className="text-[11px] font-bold text-muted-foreground/50 uppercase tracking-wider">
            &copy; {new Date().getFullYear()} DMK • Accès Restreint
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
