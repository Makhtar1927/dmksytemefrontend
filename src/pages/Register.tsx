import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Loader2, Mail, Lock, User, Phone, FileText, Coins, ArrowRight, ArrowLeft, CheckCircle, CheckCircle2, Eye, EyeOff, Clock, ShieldCheck, FileCheck, X } from 'lucide-react';
import CustomSelect from '../components/CustomSelect';
import CustomDatePicker from '../components/CustomDatePicker';
import { supabase } from '../lib/supabase';
import { getApiUrl } from '../utils/apiUrl';

const SECTORS = [
  "Vaisselle", "Café", "Restauration", "Organisation", "Sonorisation",
  "Visuelle", "Bétail", "Cuisine", "Eau & Hygiène", "Protocole",
  "Decoration", "Culturelle", "Conservatoire", "Campagne", "Jayanté Kat yi",
  "Nouveau"
];

const formatTitleCase = (val: string): string => {
  if (!val) return '';
  return val.replace(/\p{L}+/gu, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
};

const TITLE_CASE_FIELDS = ['first_name', 'last_name', 'birth_place', 'profession', 'address'];

const Register = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{ dmk_id: string } | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showTermsModal, setShowTermsModal] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    sector: '',
    gender: 'Masculin',
    birth_date: '',
    birth_place: '',
    address: '',
    profession: '',
    cni_number: '',
    cni_issue_date: '',
    cni_expiry_date: '',
    blood_type: '',
    join_date: new Date().toISOString().split('T')[0],
    sass_magal: '',
    sass_ziaar: '',
    sass_kst: '',
    sass_cahier: '',
    sass_projets: '',
    sass_autres: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    let formattedValue = value;

    if (TITLE_CASE_FIELDS.includes(name)) {
      formattedValue = formatTitleCase(value);
    } else if (name === 'email') {
      formattedValue = value.toLowerCase();
    }

    setFormData(prev => ({ ...prev, [name]: formattedValue }));
    if (fieldErrors[name] || (name === 'password' && fieldErrors.confirmPassword)) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[name];
        if (name === 'password' || name === 'confirmPassword') {
          delete next.confirmPassword;
        }
        return next;
      });
    }
  };

  const focusFirstError = (errors: Record<string, string>) => {
    const order = [
      'first_name',
      'last_name',
      'email',
      'phone',
      'password',
      'confirmPassword',
      'birth_date',
      'birth_place',
      'address',
      'cni_number',
      'join_date',
      'acceptedTerms',
    ];
    const firstKey = order.find((k) => Boolean(errors[k]));
    if (!firstKey) return;
    requestAnimationFrame(() => {
      const container = document.querySelector(`[data-error-key="${firstKey}"]`) as HTMLElement | null;
      if (container) {
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const input = container.querySelector('input, button, select') as HTMLElement | null;
        input?.focus?.();
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const newErrors: Record<string, string> = {};

    if (!formData.first_name.trim()) {
      newErrors.first_name = 'Le prénom est obligatoire.';
    }
    if (!formData.last_name.trim()) {
      newErrors.last_name = 'Le nom est obligatoire.';
    }
    const emailTrim = formData.email.trim();
    if (!emailTrim) {
      newErrors.email = 'L\'adresse email est obligatoire.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      newErrors.email = 'Format d\'email invalide (ex: nom@domaine.com).';
    }
    const phoneTrim = formData.phone.trim();
    if (!phoneTrim) {
      newErrors.phone = 'Le numéro de téléphone est obligatoire.';
    } else if (phoneTrim.replace(/[^\d]/g, '').length < 7) {
      newErrors.phone = 'Numéro de téléphone invalide (minimum 7 chiffres).';
    }
    if (!formData.password) {
      newErrors.password = 'Le mot de passe est obligatoire.';
    } else if (formData.password.trim().length < 6) {
      newErrors.password = 'Le mot de passe doit contenir au moins 6 caractères.';
    }
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Veuillez confirmer votre mot de passe.';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Les deux mots de passe ne correspondent pas.';
    }
    if (!formData.birth_date.trim()) {
      newErrors.birth_date = 'La date de naissance est obligatoire.';
    }
    if (!formData.birth_place.trim()) {
      newErrors.birth_place = 'Le lieu de naissance est obligatoire.';
    }
    if (!formData.address.trim()) {
      newErrors.address = 'L\'adresse complète est obligatoire.';
    }
    if (!formData.cni_number.trim()) {
      newErrors.cni_number = 'Le numéro CNI est obligatoire.';
    }
    if (!formData.join_date.trim()) {
      newErrors.join_date = 'La date d\'adhésion est obligatoire.';
    }
    if (!acceptedTerms) {
      newErrors.acceptedTerms = 'Vous devez accepter la politique de confidentialité et les conditions d\'utilisation.';
    }

    if (Object.keys(newErrors).length > 0) {
      setFieldErrors(newErrors);
      const count = Object.keys(newErrors).length;
      setError(
        count === 1
          ? Object.values(newErrors)[0]
          : `Veuillez corriger les ${count} champs signalés ci-dessous.`
      );
      focusFirstError(newErrors);
      return;
    }

    setLoading(true);

    const cleanFirstName = formatTitleCase(formData.first_name.trim());
    const cleanLastName = formatTitleCase(formData.last_name.trim());
    const cleanBirthPlace = formData.birth_place ? formatTitleCase(formData.birth_place.trim()) : null;
    const cleanAddress = formData.address ? formatTitleCase(formData.address.trim()) : null;
    const cleanProfession = formData.profession ? formatTitleCase(formData.profession.trim()) : null;
    const cleanEmail = formData.email.trim().toLowerCase();

    try {
      const API_URL = getApiUrl();
      const response = await fetch(`${API_URL}/api/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: cleanFirstName,
          last_name: cleanLastName,
          email: cleanEmail,
          password: formData.password,
          phone: formData.phone,
          sector: formData.sector,
          gender: formData.gender,
          birth_date: formData.birth_date,
          birth_place: cleanBirthPlace,
          address: cleanAddress,
          profession: cleanProfession,
          cni_number: formData.cni_number,
          cni_issue_date: formData.cni_issue_date,
          cni_expiry_date: formData.cni_expiry_date,
          blood_type: formData.blood_type,
          join_date: formData.join_date,
          sass_magal: Number(formData.sass_magal) || 0,
          sass_ziaar: Number(formData.sass_ziaar) || 0,
          sass_kst: Number(formData.sass_kst) || 0,
          sass_cahier: Number(formData.sass_cahier) || 0,
          sass_projets: Number(formData.sass_projets) || 0,
          sass_autres: Number(formData.sass_autres) || 0
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Une erreur est survenue lors de l\'inscription.');
      }

      setSuccessData({ dmk_id: data.dmk_id });

      } catch (err: unknown) {
      // Direct client fallback via Supabase if backend fails
      try {
        const cleanEmail = formData.email.trim().toLowerCase();

        // 0. Vérification préalable si le membre existe déjà
        const { data: existingMember } = await supabase
          .from('members')
          .select('id')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (existingMember) {
          setError(`Cette adresse email (${cleanEmail}) est déjà enregistrée. Veuillez vous connecter.`);
          setLoading(false);
          return;
        }

        const year = new Date().getFullYear();
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const generatedDmkId = `DMK-${year}-${randomNum}`;

        const { error: authErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password: formData.password,
          options: {
            data: {
              first_name: cleanFirstName,
              last_name: cleanLastName,
              dmk_id: generatedDmkId
            }
          }
        });

        if (authErr) {
          const authMsg = (authErr.message || '').toLowerCase();
          const authCode = authErr.code || '';
          if (
            authCode === 'user_already_exists' ||
            authErr.status === 422 ||
            authMsg.includes('already registered') ||
            authMsg.includes('already exists')
          ) {
            // Est-ce qu'il existe déjà dans members ?
            const { data: existingInDb } = await supabase
              .from('members')
              .select('id, dmk_id')
              .eq('email', cleanEmail)
              .maybeSingle();

            if (existingInDb) {
              setError(`Cette adresse email (${cleanEmail}) est déjà enregistrée. Veuillez vous connecter.`);
              setLoading(false);
              return;
            }

            // Le compte est dans auth.users mais pas dans members (inscription interrompue) !
            // On procède à l'insertion dans members pour finaliser l'inscription :
            const { error: recoveryDbErr } = await supabase.from('members').insert([{
              dmk_id: generatedDmkId,
              first_name: cleanFirstName,
              last_name: cleanLastName,
              email: cleanEmail,
              phone: formData.phone || null,
              sector: formData.sector || 'Non attribué',
              role: 'Membre Simple',
              status: 'En attente',
              gender: formData.gender || 'Masculin',
              birth_date: formData.birth_date || null,
              birth_place: cleanBirthPlace,
              address: cleanAddress,
              profession: cleanProfession,
              cni_number: formData.cni_number || null,
              cni_issue_date: formData.cni_issue_date || null,
              cni_expiry_date: formData.cni_expiry_date || null,
              blood_type: formData.blood_type || null,
              join_date: formData.join_date || new Date().toISOString().split('T')[0],
              sass_magal: Number(formData.sass_magal) || 0,
              sass_ziaar: Number(formData.sass_ziaar) || 0,
              sass_kst: Number(formData.sass_kst) || 0,
              sass_cahier: Number(formData.sass_cahier) || 0,
              sass_projets: Number(formData.sass_projets) || 0,
              sass_autres: Number(formData.sass_autres) || 0
            }]);

            if (!recoveryDbErr) {
              setLoading(false);
              setSuccessData({ dmk_id: generatedDmkId });
              return;
            } else {
              throw new Error(`Échec de l'insertion dans la base de données : ${recoveryDbErr.message}. Avez-vous exécuté le script SQL dans Supabase ?`, { cause: err });
            }
          }
          throw authErr;
        }

        const { error: dbErr } = await supabase.from('members').insert([{
          dmk_id: generatedDmkId,
          first_name: cleanFirstName,
          last_name: cleanLastName,
          email: cleanEmail,
          phone: formData.phone || null,
          sector: formData.sector || 'Non attribué',
          role: 'Membre Simple',
          status: 'En attente',
          gender: formData.gender || 'Masculin',
          birth_date: formData.birth_date || null,
          birth_place: cleanBirthPlace,
          address: cleanAddress,
          profession: cleanProfession,
          cni_number: formData.cni_number || null,
          cni_issue_date: formData.cni_issue_date || null,
          cni_expiry_date: formData.cni_expiry_date || null,
          blood_type: formData.blood_type || null,
          join_date: formData.join_date || new Date().toISOString().split('T')[0],
          sass_magal: Number(formData.sass_magal) || 0,
          sass_ziaar: Number(formData.sass_ziaar) || 0,
          sass_kst: Number(formData.sass_kst) || 0,
          sass_cahier: Number(formData.sass_cahier) || 0,
          sass_projets: Number(formData.sass_projets) || 0,
          sass_autres: Number(formData.sass_autres) || 0
        }]);

        if (dbErr) throw dbErr;

        setLoading(false);
        setSuccessData({ dmk_id: generatedDmkId });

      } catch (fallbackErr: unknown) {
        const primaryMsg = err instanceof Error ? err.message : '';
        const fallbackMsg = fallbackErr instanceof Error ? fallbackErr.message : '';
        const combinedMsg = `${primaryMsg} ${fallbackMsg}`.toLowerCase();

        if (
          combinedMsg.includes('already registered') ||
          combinedMsg.includes('already exists') ||
          combinedMsg.includes('user_already_exists') ||
          combinedMsg.includes('déjà') ||
          combinedMsg.includes('422')
        ) {
          setError(`Cette adresse email est déjà enregistrée. Veuillez vous connecter.`);
        } else {
          setError(fallbackMsg || primaryMsg || 'Échec de l\'inscription.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-y-auto py-12 px-4 font-sans">
      {/* Background decoration Orbs */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-br from-primary/20 to-blue-600/10 blur-[130px] animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-tl from-purple-600/20 to-primary/10 blur-[130px] animate-pulse"></div>
      </div>

      <div className="relative z-10 w-full max-w-3xl bg-card/80 dark:bg-card/40 backdrop-blur-xl border border-white/20 dark:border-white/10 rounded-[2.5rem] p-8 md:p-10 shadow-2xl">

        {/* Back link */}
        <div className="mb-6">
          <Link to="/login" className="inline-flex items-center text-sm font-semibold text-muted-foreground hover:text-primary transition-colors">
            <ArrowLeft size={16} className="mr-1.5" />
            Retour à la connexion
          </Link>
        </div>

        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 mx-auto mb-4 relative group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary to-blue-600 rounded-2xl blur-lg opacity-50 group-hover:opacity-75 transition-opacity"></div>
            <img 
              src="/icon.png" 
              alt="DMK Logo" 
              className="w-full h-full object-cover rounded-2xl relative z-10 shadow-md bg-white"
              onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/200x200/2563eb/white?text=DMK'; }}
            />
          </div>
          <h1 className="text-3xl font-black text-foreground tracking-tight">Inscription Membre DMK</h1>
          <p className="text-sm font-medium text-muted-foreground mt-1">Remplissez votre fiche d'inscription au registre</p>
        </div>

        {/* SUCCESS SCREEN */}
        {successData ? (
          <div className="py-8 text-center space-y-6 animate-in fade-in zoom-in duration-300">
            <div className="w-20 h-20 bg-amber-500/10 text-amber-500 border border-amber-500/20 rounded-full flex items-center justify-center mx-auto shadow-lg">
              <Clock size={44} className="animate-pulse" />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-foreground">Demande d'inscription enregistrée</h2>
              <p className="text-muted-foreground text-sm max-w-md mx-auto">
                Votre fiche a été transmise avec l'identifiant membre provisoire :
              </p>
              <div className="inline-block bg-primary/10 border border-primary/20 text-primary font-mono font-extrabold text-xl px-5 py-2 rounded-xl mt-2 shadow-inner">
                {successData.dmk_id}
              </div>
            </div>

            {/* Warning / Status Banner */}
            <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 text-left text-sm space-y-3 text-foreground max-w-lg mx-auto shadow-sm">
              <div className="font-bold flex items-center text-base border-b border-primary/10 pb-2.5 text-primary">
                <ShieldCheck size={20} className="mr-2 shrink-0 text-primary" />
                Compte en attente de validation
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Votre compte est actuellement <span className="font-bold text-foreground">en attente d'activation</span>. Votre dossier sera examiné et <span className="font-bold text-foreground">validé par l'administrateur d'ici 48h</span> après vérification des informations fournies.
              </p>
              
              {/* Timeline Steps - Professional Unicolor Vector Icons */}
              <div className="pt-2 grid grid-cols-3 gap-2.5 text-center text-xs font-semibold">
                <div className="bg-primary/10 text-primary p-3 rounded-xl border border-primary/20 flex flex-col items-center justify-center">
                  <CheckCircle size={18} className="mb-1 text-primary" />
                  <span className="block text-[10px] uppercase text-primary/70 font-extrabold">Étape 1</span>
                  <span className="text-[11px] font-bold">Soumise</span>
                </div>
                <div className="bg-primary/10 text-primary p-3 rounded-xl border border-primary/20 flex flex-col items-center justify-center">
                  <Clock size={18} className="mb-1 text-primary animate-pulse" />
                  <span className="block text-[10px] uppercase text-primary/70 font-extrabold">Étape 2</span>
                  <span className="text-[11px] font-bold">Examen (48h max)</span>
                </div>
                <div className="bg-muted/40 text-muted-foreground p-3 rounded-xl border border-border/50 flex flex-col items-center justify-center">
                  <Lock size={18} className="mb-1 text-muted-foreground/60" />
                  <span className="block text-[10px] uppercase text-muted-foreground/60 font-extrabold">Étape 3</span>
                  <span className="text-[11px] font-bold">Activation</span>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <button
                onClick={() => navigate('/login')}
                className="w-full max-w-xs bg-gradient-to-r from-primary to-blue-600 text-white font-extrabold py-3.5 rounded-2xl hover:shadow-lg transition-all active:scale-[0.98] inline-flex items-center justify-center"
              >
                Retour à la page de connexion
                <ArrowRight size={18} className="ml-2" />
              </button>
            </div>
          </div>
        ) : (
          /* FORM CONTENT */
          <form onSubmit={handleSubmit} noValidate className="space-y-8">
            {error && (
              <div className="bg-red-500/10 text-red-600 dark:text-red-400 p-4 rounded-2xl text-sm border border-red-500/30 font-medium flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-red-500 shrink-0"></div>
                    <span className="font-bold">{error}</span>
                  </div>
                  {error.includes('déjà') && (
                    <Link
                      to="/login"
                      className="px-3.5 py-1.5 bg-red-500 text-white rounded-xl text-xs font-bold shrink-0 hover:bg-red-600 transition-colors shadow-sm"
                    >
                      Se connecter
                    </Link>
                  )}
                </div>
                {Object.keys(fieldErrors).length > 1 && (
                  <ul className="list-disc pl-6 space-y-0.5 text-xs">
                    {Object.values(fieldErrors).map((msg, idx) => (
                      <li key={idx}>{msg}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* SECTION 1: Informations Principales & Connexion */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2 text-primary font-extrabold text-base border-b border-border/50 pb-2">
                <User size={18} />
                <span>1. Informations de Connexion & Identité</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div data-error-key="first_name">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Prénom *</label>
                  <input required name="first_name" value={formData.first_name} onChange={handleChange} placeholder="Moustapha" type="text" className={`w-full px-4 py-3 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.first_name ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                  {fieldErrors.first_name && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.first_name}</p>}
                </div>
                <div data-error-key="last_name">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Nom *</label>
                  <input required name="last_name" value={formData.last_name} onChange={handleChange} placeholder="Diop" type="text" className={`w-full px-4 py-3 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.last_name ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                  {fieldErrors.last_name && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.last_name}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div data-error-key="email">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Adresse Email *</label>
                  <div className="relative">
                    <input required name="email" value={formData.email} onChange={handleChange} placeholder="exemple@dmk.com" type="email" className={`w-full pl-10 pr-4 py-3 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.email ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  </div>
                  {fieldErrors.email && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.email}</p>}
                </div>
                <div data-error-key="phone">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Numéro de Téléphone *</label>
                  <div className="relative">
                    <input required name="phone" value={formData.phone} onChange={handleChange} placeholder="+221 77 000 00 00" type="tel" className={`w-full pl-10 pr-4 py-3 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.phone ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                    <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  </div>
                  {fieldErrors.phone && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.phone}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div data-error-key="password">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Mot de passe *</label>
                  <div className="relative">
                    <input required name="password" value={formData.password} onChange={handleChange} placeholder="••••••••" type={showPassword ? 'text' : 'password'} className={`w-full pl-10 pr-10 py-3 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.password ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                    <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.password && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.password}</p>}
                </div>
                <div data-error-key="confirmPassword">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Confirmer le mot de passe *</label>
                  <div className="relative">
                    <input required name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} placeholder="••••••••" type={showConfirmPassword ? 'text' : 'password'} className={`w-full pl-10 pr-10 py-3 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.confirmPassword ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                    <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.confirmPassword}</p>}
                </div>
              </div>

              {/* Validations visuelles en direct */}
              <div className="rounded-xl bg-muted/40 border border-border/40 p-3.5 space-y-1.5 text-xs font-semibold">
                <div className={`flex items-center gap-2 ${formData.password.trim().length >= 6 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                  <CheckCircle2 size={15} className="shrink-0" />
                  <span>Au moins 6 caractères</span>
                </div>
                <div className={`flex items-center gap-2 ${formData.password.length > 0 && formData.password === formData.confirmPassword ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                  <CheckCircle2 size={15} className="shrink-0" />
                  <span>Les deux mots de passe sont identiques</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Secteur / Dahira</label>
                  <CustomSelect
                    value={formData.sector}
                    onChange={(val) => setFormData(prev => ({ ...prev, sector: val }))}
                    options={[
                      { value: '', label: 'Sélectionner un secteur' },
                      ...SECTORS.map(s => ({ value: s, label: s })),
                    ]}
                    fullWidth
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Sexe / Genre</label>
                  <CustomSelect
                    value={formData.gender}
                    onChange={(val) => setFormData(prev => ({ ...prev, gender: val }))}
                    options={[
                      { value: 'Masculin', label: 'Masculin' },
                      { value: 'Féminin', label: 'Féminin' },
                    ]}
                    fullWidth
                  />
                </div>
              </div>
            </div>

            {/* SECTION 2: Informations Personnelles & Administratives */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center space-x-2 text-primary font-extrabold text-base border-b border-border/50 pb-2">
                <FileText size={18} />
                <span>2. Informations Personnelles & Administratives</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div data-error-key="birth_date">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Date de naissance *</label>
                  <CustomDatePicker
                    value={formData.birth_date}
                    error={Boolean(fieldErrors.birth_date)}
                    onChange={(val) => {
                      setFormData(prev => ({ ...prev, birth_date: val }));
                      if (fieldErrors.birth_date) {
                        setFieldErrors(prev => {
                          const next = { ...prev };
                          delete next.birth_date;
                          return next;
                        });
                      }
                    }}
                  />
                  {fieldErrors.birth_date && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.birth_date}</p>}
                </div>
                <div data-error-key="birth_place">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Lieu de naissance *</label>
                  <input required name="birth_place" value={formData.birth_place} onChange={handleChange} placeholder="Ex: Dakar" type="text" className={`w-full px-3 py-2.5 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.birth_place ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                  {fieldErrors.birth_place && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.birth_place}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Profession</label>
                  <input name="profession" value={formData.profession} onChange={handleChange} placeholder="Ex: Ingénieur" type="text" className="w-full px-3 py-2.5 bg-background/50 border border-border/60 rounded-xl text-foreground font-medium focus:ring-2 focus:ring-primary outline-none text-sm" />
                </div>
              </div>

              <div data-error-key="address">
                <label className="block text-xs font-bold text-foreground/80 mb-1">Adresse complète *</label>
                <input required name="address" value={formData.address} onChange={handleChange} placeholder="Ex: Cité Keur Gorgui, Villa 123" type="text" className={`w-full px-3 py-2.5 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.address ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                {fieldErrors.address && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.address}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div data-error-key="cni_number">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Numéro CNI *</label>
                  <input required name="cni_number" value={formData.cni_number} onChange={handleChange} placeholder="1 234 5678 90123" type="text" className={`w-full px-3 py-2.5 bg-background/50 border rounded-xl text-foreground font-medium outline-none transition-all text-sm ${fieldErrors.cni_number ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500' : 'border-border/60 focus:ring-2 focus:ring-primary'}`} />
                  {fieldErrors.cni_number && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.cni_number}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Délivrance CNI</label>
                  <CustomDatePicker
                    value={formData.cni_issue_date}
                    onChange={(val) => setFormData(prev => ({ ...prev, cni_issue_date: val }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Expiration CNI</label>
                  <CustomDatePicker
                    value={formData.cni_expiry_date}
                    onChange={(val) => setFormData(prev => ({ ...prev, cni_expiry_date: val }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Groupe Sanguin</label>
                  <CustomSelect
                    value={formData.blood_type}
                    onChange={(val) => setFormData(prev => ({ ...prev, blood_type: val }))}
                    options={[
                      { value: '', label: 'Non spécifié' },
                      ...['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bt => ({ value: bt, label: bt })),
                    ]}
                    fullWidth
                  />
                </div>
                <div data-error-key="join_date">
                  <label className="block text-xs font-bold text-foreground/80 mb-1">Date d'adhésion *</label>
                  <CustomDatePicker
                    value={formData.join_date}
                    error={Boolean(fieldErrors.join_date)}
                    onChange={(val) => {
                      setFormData(prev => ({ ...prev, join_date: val }));
                      if (fieldErrors.join_date) {
                        setFieldErrors(prev => {
                          const next = { ...prev };
                          delete next.join_date;
                          return next;
                        });
                      }
                    }}
                  />
                  {fieldErrors.join_date && <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.join_date}</p>}
                </div>
              </div>
            </div>

            {/* SECTION 3: Engagements Financiers (Sass) */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center space-x-2 text-primary font-extrabold text-base border-b border-border/50 pb-2">
                <Coins size={18} />
                <span>3. Engagements Financiers (Prévisions Sass en FCFA)</span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Magal/Gamou</label>
                  <input name="sass_magal" value={formData.sass_magal} onChange={handleChange} placeholder="0" type="number" className="w-full px-3 py-2 bg-background/50 border border-border/60 rounded-xl text-foreground font-medium focus:ring-2 focus:ring-primary outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Ziaar</label>
                  <input name="sass_ziaar" value={formData.sass_ziaar} onChange={handleChange} placeholder="0" type="number" className="w-full px-3 py-2 bg-background/50 border border-border/60 rounded-xl text-foreground font-medium focus:ring-2 focus:ring-primary outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Keur Serigne Touba</label>
                  <input name="sass_kst" value={formData.sass_kst} onChange={handleChange} placeholder="0" type="number" className="w-full px-3 py-2 bg-background/50 border border-border/60 rounded-xl text-foreground font-medium focus:ring-2 focus:ring-primary outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Cahier S. Mountakha</label>
                  <input name="sass_cahier" value={formData.sass_cahier} onChange={handleChange} placeholder="0" type="number" className="w-full px-3 py-2 bg-background/50 border border-border/60 rounded-xl text-foreground font-medium focus:ring-2 focus:ring-primary outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Projets</label>
                  <input name="sass_projets" value={formData.sass_projets} onChange={handleChange} placeholder="0" type="number" className="w-full px-3 py-2 bg-background/50 border border-border/60 rounded-xl text-foreground font-medium focus:ring-2 focus:ring-primary outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Autres</label>
                  <input name="sass_autres" value={formData.sass_autres} onChange={handleChange} placeholder="0" type="number" className="w-full px-3 py-2 bg-background/50 border border-border/60 rounded-xl text-foreground font-medium focus:ring-2 focus:ring-primary outline-none text-sm" />
                </div>
              </div>
            </div>

            {/* SECTION 4: POLITIQUE DE CONFIDENTIALITÉ ET CONDITIONS */}
            <div data-error-key="acceptedTerms" className="pt-4 border-t border-border/60 space-y-3">
              <div className={`flex items-start space-x-3 p-4 rounded-2xl border transition-all ${
                fieldErrors.acceptedTerms
                  ? 'border-red-500 ring-2 ring-red-500/20 bg-red-500/10'
                  : 'bg-muted/20 border-border/50'
              }`}>
                <input
                  type="checkbox"
                  id="terms_checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => {
                    setAcceptedTerms(e.target.checked);
                    if (e.target.checked && fieldErrors.acceptedTerms) {
                      setFieldErrors(prev => {
                        const next = { ...prev };
                        delete next.acceptedTerms;
                        return next;
                      });
                    }
                  }}
                  className="mt-1 w-5 h-5 accent-primary rounded-lg cursor-pointer"
                />
                <label htmlFor="terms_checkbox" className="text-xs text-foreground/90 leading-relaxed cursor-pointer font-medium">
                  J'accepte la <button type="button" onClick={() => setShowTermsModal(true)} className="text-primary font-bold underline hover:opacity-80">Politique de Confidentialité</button> et les <button type="button" onClick={() => setShowTermsModal(true)} className="text-primary font-bold underline hover:opacity-80">Conditions d'Utilisation</button> du système DMK. Mes données personnelles seront traitées de manière sécurisée et confidentielle pour la gestion interne de l'organisation. *
                </label>
              </div>
              {fieldErrors.acceptedTerms && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">{fieldErrors.acceptedTerms}</p>
              )}

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="inline-flex items-center text-xs font-semibold text-primary hover:underline"
                >
                  <FileCheck size={14} className="mr-1.5" />
                  Consulter les Conditions & Politique de Confidentialité
                </button>
              </div>
            </div>

            {/* SUBMIT BUTTON */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading || !acceptedTerms}
                className="w-full bg-gradient-to-r from-primary to-blue-600 text-white py-4 rounded-2xl font-extrabold flex items-center justify-center hover:shadow-xl hover:shadow-primary/25 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed group"
              >
                {loading ? (
                  <Loader2 className="animate-spin w-5 h-5" />
                ) : (
                  <>
                    Envoyer ma demande d'inscription
                    <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" strokeWidth={2.5} />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* MODAL POLITIQUE DE CONFIDENTIALITÉ ET CONDITIONS */}
      {showTermsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-card w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl p-6 md:p-8 border border-border shadow-2xl relative">
            <button
              onClick={() => setShowTermsModal(false)}
              className="absolute top-6 right-6 p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              <X size={20} />
            </button>

            <div className="flex items-center space-x-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <ShieldCheck size={24} />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-foreground">Politique & Conditions DMK</h3>
                <p className="text-xs text-muted-foreground font-medium">Système d'Information DMK • Engagement & Confidentialité</p>
              </div>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-muted-foreground pr-1 custom-scrollbar">
              <div className="p-3 bg-muted/30 rounded-xl border border-border/40">
                <h4 className="font-extrabold text-foreground mb-1 text-sm">1. Protection des données personnelles</h4>
                <p>
                  Les informations recueillies (nom, prénom, CNI, téléphone, adresse, engagements financiers) font l'objet d'un traitement sécurisé. Elles sont exclusivement destinées à la gestion interne des membres et des activités de l'organisation DMK.
                </p>
              </div>

              <div className="p-3 bg-muted/30 rounded-xl border border-border/40">
                <h4 className="font-extrabold text-foreground mb-1 text-sm">2. Confidentialité & Sécurité</h4>
                <p>
                  Vos informations ne seront en aucun cas transmises ni vendues à des tiers. Les mots de passe et données sensibles sont stockés selon les standards de sécurité actuels pour empêcher tout accès non autorisé.
                </p>
              </div>

              <div className="p-3 bg-muted/30 rounded-xl border border-border/40">
                <h4 className="font-extrabold text-foreground mb-1 text-sm">3. Processus de validation des comptes (48h)</h4>
                <p>
                  Toute nouvelle demande d'inscription est soumise avec le statut <strong>"En attente"</strong>. Le bureau administrateur étudie chaque dossier et procède à sa validation dans un délai maximum de <strong>48 heures</strong>.
                </p>
              </div>

              <div className="p-3 bg-muted/30 rounded-xl border border-border/40">
                <h4 className="font-extrabold text-foreground mb-1 text-sm">4. Engagements des membres</h4>
                <p>
                  En soumettant cette demande, le membre s'engage à fournir des informations exactes et à respecter le règlement intérieur et les valeurs morales de l'organisation DMK.
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border/50 flex items-center justify-between gap-3">
              <button
                onClick={() => setShowTermsModal(false)}
                className="px-4 py-2.5 text-xs font-semibold text-muted-foreground hover:bg-muted rounded-xl transition-colors"
              >
                Fermer
              </button>
              <button
                onClick={() => {
                  setAcceptedTerms(true);
                  setShowTermsModal(false);
                }}
                className="bg-primary text-primary-foreground text-xs font-extrabold px-5 py-2.5 rounded-xl hover:opacity-90 transition-opacity"
              >
                J'accepte les conditions
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Register;
