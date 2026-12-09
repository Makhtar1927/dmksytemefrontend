import { useEffect, useState, useRef } from 'react';
import { Search, Plus, MoreVertical, Shield, Loader2, X, Edit, Trash2, Power, CheckCircle, XCircle, Copy, Key, Clock, UserCheck, Bell, Users, MapPin, Layers, RefreshCw } from 'lucide-react';
import CustomSelect from '../components/CustomSelect';
import CustomDatePicker from '../components/CustomDatePicker';
import { supabase } from '../lib/supabase';
import { logActivity } from '../utils/logger';
import { getApiUrl } from '../utils/apiUrl';

type Member = {
  id: string;
  dmk_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  role: string;
  sector: string;
  status: string;
  birth_date?: string;
  birth_place?: string;
  address?: string;
  cni_number?: string;
  cni_issue_date?: string;
  cni_expiry_date?: string;
  blood_type?: string;
  gender?: string;
  join_date?: string;
  profession?: string;
  sass_magal?: number;
  sass_ziaar?: number;
  sass_kst?: number;
  sass_cahier?: number;
  sass_projets?: number;
  sass_autres?: number;
  must_change_password?: boolean;
  temp_password_expires_at?: string | null;
};

const SECTORS = [
  "Vaisselle", "Café", "Restauration", "Organisation", "Sonorisation",
  "Visuelle", "Bétail", "Cuisine", "Eau & Hygiène", "Protocole",
  "Decoration", "Culturelle", "Conservatoire", "Campagne", "Jayanté Kat yi",
  "Nouveau"
];

const ROLES = [
  "Membre", "Membre Bureau", "Dieuwrigne Darou", "Trésorier",
  "Secrétaire Général", "Vice-Dieuwrigne", "Dieuwrigne", "Administrateur général",
  "Sage", "Commissaire au compte"
];

const TITLE_CASE_FIELDS = ['first_name', 'last_name', 'birth_place', 'profession', 'address'];

export const formatTitleCase = (val: string): string => {
  if (!val) return '';
  return val.replace(/\p{L}+/gu, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
};

const Members = () => {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('Tous les rôles');
  const [sectorFilter, setSectorFilter] = useState('Tous les secteurs');
  const [sassFilter, setSassFilter] = useState('Tous les Sass');
  const [statusFilter, setStatusFilter] = useState('Tous les statuts');
  const [pendingCount, setPendingCount] = useState(0);

  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const ITEMS_PER_PAGE = 50;

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [newMemberCredentials, setNewMemberCredentials] = useState<{id: string, firstName: string, lastName: string, email: string, password: string, status: string} | null>(null);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    role: 'Membre',
    sector: '',
    birth_date: '',
    birth_place: '',
    address: '',
    cni_number: '',
    cni_issue_date: '',
    cni_expiry_date: '',
    blood_type: '',
    gender: '',
    join_date: '',
    profession: '',
    sass_magal: 0,
    sass_ziaar: 0,
    sass_kst: 0,
    sass_cahier: 0,
    sass_projets: 0,
    sass_autres: 0,
  });

  // Reset Password Modal state (Gestion mot de passe oublié)
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetMember, setResetMember] = useState<Member | null>(null);
  const [resetLinkResult, setResetLinkResult] = useState<{ resetUrl: string; expiresAt: string } | null>(null);
  const [resetError, setResetError] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  // Validate Member Modal state
  const [validateModalOpen, setValidateModalOpen] = useState(false);
  const [validateMember, setValidateMember] = useState<Member | null>(null);
  const [validateConfirmed, setValidateConfirmed] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validateError, setValidateError] = useState('');
  const [validateCopied, setValidateCopied] = useState(false);

  // Action Menu State
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLTableElement>(null);

  const fetchMembers = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('members')
        .select('*', { count: 'exact' });

      // Apply filters
      if (searchQuery) {
        query = query.or(`first_name.ilike.%${searchQuery}%,last_name.ilike.%${searchQuery}%,dmk_id.ilike.%${searchQuery}%`);
      }
      if (roleFilter !== 'Tous les rôles') {
        if (roleFilter === 'Membre') {
          query = query.in('role', ['Membre', 'Membre Simple']);
        } else {
          query = query.eq('role', roleFilter);
        }
      }
      if (sectorFilter !== 'Tous les secteurs') {
        query = query.eq('sector', sectorFilter);
      }
      if (statusFilter !== 'Tous les statuts') {
        query = query.eq('status', statusFilter);
      }
      if (sassFilter !== 'Tous les Sass') {
        if (sassFilter === 'Magal/Gamou') query = query.gt('sass_magal', 0);
        if (sassFilter === 'Ziaar') query = query.gt('sass_ziaar', 0);
        if (sassFilter === 'Keur S. Touba') query = query.gt('sass_kst', 0);
        if (sassFilter === 'Cahier') query = query.gt('sass_cahier', 0);
        if (sassFilter === 'Projets') query = query.gt('sass_projets', 0);
        if (sassFilter === 'Autres') query = query.gt('sass_autres', 0);
      }

      // Apply pagination
      const from = (page - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;
      
      const { data, count, error } = await query
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) throw error;
      
      setMembers(data || []);
      setTotalPages(count ? Math.ceil(count / ITEMS_PER_PAGE) : 1);

      // Count pending members separately for the banner
      const { count: pCount } = await supabase
        .from('members')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'En attente');
      setPendingCount(pCount || 0);
    } catch (err: any) {
      console.error('Erreur lors du chargement des membres:', err.message);
      setError('Impossible de charger la liste des membres. Avez-vous exécuté le script SQL dans Supabase ?');
    } finally {
      setLoading(false);
    }
  };

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [searchQuery, roleFilter, sectorFilter, sassFilter, statusFilter]);

  // Fetch when page or filters change
  useEffect(() => {
    fetchMembers();
  }, [page, searchQuery, roleFilter, sectorFilter, sassFilter, statusFilter]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Realtime subscription — re-fetch when members table changes
  useEffect(() => {
    const channel = supabase
      .channel('members_admin_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, () => fetchMembers())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [page, searchQuery, roleFilter, sectorFilter, sassFilter, statusFilter]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    let formattedValue = value;

    if (TITLE_CASE_FIELDS.includes(name)) {
      formattedValue = formatTitleCase(value);
    } else if (name === 'email') {
      formattedValue = value.toLowerCase();
    }

    setFormData(prev => ({ ...prev, [name]: formattedValue }));
  };

  const generateDmkId = async () => {
    const year = new Date().getFullYear();
    let isUnique = false;
    let formattedNumber = '';
    
    while (!isUnique) {
      // Generate a random number between 1000 and 9999
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      formattedNumber = randomNum.toString();
      
      // Check if it already exists (using limit instead of single to avoid 406 error)
      const { data } = await supabase
        .from('members')
        .select('id')
        .eq('dmk_id', `DMK-${year}-${formattedNumber}`)
        .limit(1);
        
      if (!data || data.length === 0) {
        isUnique = true;
      }
    }
    
    return `DMK-${year}-${formattedNumber}`;
  };

  const generatePassword = () => {
    // Caractères non ambigus (pas de l, 1, I, 0, O)
    const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#*';
    let pass = 'DMK-';
    for (let i = 0; i < 5; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pass;
  };

  const handleOpenAddModal = () => {
    setEditingMember(null);
    setFormData({
      first_name: '', last_name: '', email: '', phone: '', role: 'Membre', sector: '',
      birth_date: '', birth_place: '', address: '', cni_number: '', cni_issue_date: '', cni_expiry_date: '', blood_type: '', gender: '', join_date: '', profession: '',
      sass_magal: 0, sass_ziaar: 0, sass_kst: 0, sass_cahier: 0, sass_projets: 0, sass_autres: 0
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (member: Member) => {
    setActiveDropdown(null);
    setEditingMember(member);
    setFormData({
      first_name: member.first_name,
      last_name: member.last_name,
      email: member.email || '',
      phone: member.phone || '',
      role: member.role === 'Membre Simple' ? 'Membre' : member.role,
      sector: member.sector || '',
      birth_date: member.birth_date || '',
      birth_place: member.birth_place || '',
      address: member.address || '',
      cni_number: member.cni_number || '',
      cni_issue_date: member.cni_issue_date || '',
      cni_expiry_date: member.cni_expiry_date || '',
      blood_type: member.blood_type || '',
      gender: member.gender || '',
      join_date: member.join_date || '',
      profession: member.profession || '',
      sass_magal: member.sass_magal || 0,
      sass_ziaar: member.sass_ziaar || 0,
      sass_kst: member.sass_kst || 0,
      sass_cahier: member.sass_cahier || 0,
      sass_projets: member.sass_projets || 0,
      sass_autres: member.sass_autres || 0,
    });
    setIsModalOpen(true);
  };

  const parseNumericCommitment = (val: unknown): number => {
    if (val === '' || val === null || val === undefined) return 0;
    const num = Number(val);
    return isNaN(num) ? 0 : Math.max(0, num);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedMagal = parseNumericCommitment(formData.sass_magal);
    const parsedZiaar = parseNumericCommitment(formData.sass_ziaar);
    const parsedKst = parseNumericCommitment(formData.sass_kst);
    const parsedCahier = parseNumericCommitment(formData.sass_cahier);
    const parsedProjets = parseNumericCommitment(formData.sass_projets);
    const parsedAutres = parseNumericCommitment(formData.sass_autres);

    // Validation des valeurs négatives pour les engagements
    if (
      parsedMagal < 0 ||
      parsedZiaar < 0 ||
      parsedKst < 0 ||
      parsedCahier < 0 ||
      parsedProjets < 0 ||
      parsedAutres < 0
    ) {
      alert("Les engagements financiers ne peuvent pas être négatifs.");
      return;
    }

    setIsSubmitting(true);

    const cleanFirstName = formatTitleCase(formData.first_name.trim());
    const cleanLastName = formatTitleCase(formData.last_name.trim());
    const cleanBirthPlace = formData.birth_place ? formatTitleCase(formData.birth_place.trim()) : null;
    const cleanAddress = formData.address ? formatTitleCase(formData.address.trim()) : null;
    const cleanProfession = formData.profession ? formatTitleCase(formData.profession.trim()) : null;
    
    try {
      if (editingMember) {
        // Update existing member
        // Si l'email a été modifié, on doit le mettre à jour dans Supabase Auth
        const oldEmail = editingMember.email;
        const newEmail = formData.email ? formData.email.trim().toLowerCase() : null;
        
        if (oldEmail && newEmail && oldEmail !== newEmail) {
          const API_URL = getApiUrl();
          const { data: { session: adminSess } } = await supabase.auth.getSession();
          const updateEmailResponse = await fetch(`${API_URL}/api/users/update-email`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(adminSess?.access_token ? { 'Authorization': `Bearer ${adminSess.access_token}` } : {})
            },
            body: JSON.stringify({ oldEmail, newEmail })
          });
          
          if (!updateEmailResponse.ok) {
            const errorData = await updateEmailResponse.json();
            if (updateEmailResponse.status === 409) {
              alert(errorData.message);
              setIsSubmitting(false);
              return;
            }
            throw new Error(errorData.message || 'Erreur lors de la mise à jour de l\'email dans Auth');
          }
        }

        const { error } = await supabase
          .from('members')
          .update({
            first_name: cleanFirstName,
            last_name: cleanLastName,
            email: newEmail,
            phone: formData.phone || null,
            role: formData.role,
            sector: formData.sector || null,
            birth_date: formData.birth_date || null,
            birth_place: cleanBirthPlace,
            address: cleanAddress,
            cni_number: formData.cni_number || null,
            cni_issue_date: formData.cni_issue_date || null,
            cni_expiry_date: formData.cni_expiry_date || null,
            blood_type: formData.blood_type || null,
            gender: formData.gender || null,
            join_date: formData.join_date || null,
            profession: cleanProfession,
            sass_magal: parsedMagal,
            sass_ziaar: parsedZiaar,
            sass_kst: parsedKst,
            sass_cahier: parsedCahier,
            sass_projets: parsedProjets,
            sass_autres: parsedAutres,
          })
          .eq('id', editingMember.id);

        if (error) throw error;
        
        await logActivity('MODIFICATION', 'MEMBRE', `Modification des informations de ${cleanFirstName} ${cleanLastName}`, formData.sector || 'N/A');
      } else {
        // Insert new member
        const dmk_id = await generateDmkId();
        
        // 1. Generate auth credentials
        const generatedPassword = generatePassword();
        const loginEmail = formData.email ? formData.email.trim().toLowerCase() : `${dmk_id.toLowerCase()}@dmk.sn`;

        // 2. Préparation des données du membre
        const newMemberData = {
          dmk_id,
          first_name: cleanFirstName,
          last_name: cleanLastName,
          phone: formData.phone || null,
          role: formData.role,
          sector: formData.sector || null,
          birth_date: formData.birth_date || null,
          birth_place: cleanBirthPlace,
          address: cleanAddress,
          cni_number: formData.cni_number || null,
          cni_issue_date: formData.cni_issue_date || null,
          cni_expiry_date: formData.cni_expiry_date || null,
          blood_type: formData.blood_type || null,
          gender: formData.gender || null,
          join_date: formData.join_date || null,
          profession: cleanProfession,
          sass_magal: parsedMagal,
          sass_ziaar: parsedZiaar,
          sass_kst: parsedKst,
          sass_cahier: parsedCahier,
          sass_projets: parsedProjets,
          sass_autres: parsedAutres,
          status: 'Actif'
        };

        // 3. Appel de l'API Backend pour créer le compte et insérer en DB simultanément
        const API_URL = getApiUrl();
        const { data: { session: adminSess } } = await supabase.auth.getSession();
        const response = await fetch(`${API_URL}/api/users/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(adminSess?.access_token ? { 'Authorization': `Bearer ${adminSess.access_token}` } : {})
          },
          body: JSON.stringify({
            email: loginEmail,
            password: generatedPassword,
            userData: newMemberData
          })
        });

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 409) {
            alert(`Impossible de créer le membre : L'adresse email "${loginEmail}" est déjà utilisée par un autre compte.`);
            setIsSubmitting(false);
            return;
          }
          throw new Error(data.message || 'Erreur lors de la création du membre');
        }
        
        await logActivity('CRÉATION', 'MEMBRE', `Création du membre ${formData.first_name} ${formData.last_name} (${dmk_id})`, formData.sector || 'N/A');
        
        // 5. Alert the admin with credentials
        setNewMemberCredentials({
          id: dmk_id,
          firstName: formData.first_name,
          lastName: formData.last_name,
          email: loginEmail,
          password: generatedPassword,
          status: `✅ Compte activé avec succès`
        });
      }

      setIsModalOpen(false);
      setEditingMember(null);
      setFormData({
        first_name: '', last_name: '', email: '', phone: '', role: 'Membre', sector: '',
        birth_date: '', birth_place: '', address: '', cni_number: '', cni_issue_date: '', cni_expiry_date: '', blood_type: '', gender: '', join_date: '', profession: '',
        sass_magal: 0, sass_ziaar: 0, sass_kst: 0, sass_cahier: 0, sass_projets: 0, sass_autres: 0
      });
      fetchMembers();
      
    } catch (err: any) {
      console.error("Erreur d'enregistrement:", err.message);
      alert("Une erreur est survenue lors de l'enregistrement du membre.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    setActiveDropdown(null);
    // En attente -> Actif ; Actif -> Inactif ; Inactif -> Actif
    const newStatus = currentStatus === 'Actif' ? 'Inactif' : 'Actif';
    
    try {
      const { error } = await supabase
        .from('members')
        .update({ status: newStatus })
        .eq('id', id);
        
      if (error) throw error;
      setMembers(members.map(m => m.id === id ? { ...m, status: newStatus } : m));
      
      const member = members.find(m => m.id === id);
      if (member) {
        await logActivity('MODIFICATION', 'MEMBRE', `Changement de statut en ${newStatus} pour ${member.first_name} ${member.last_name}`, member.sector || 'N/A');
      }
    } catch (err: any) {
      alert("Erreur lors de la modification du statut.");
    }
  };

  const openValidateModal = (member: Member) => {
    setActiveDropdown(null);
    setValidateMember(member);
    setValidateConfirmed(false);
    setValidateError('');
    setValidateCopied(false);
    setValidateModalOpen(true);
  };

  const handleConfirmValidateMember = async () => {
    if (!validateMember) return;
    setIsValidating(true);
    setValidateError('');
    try {
      const { error } = await supabase
        .from('members')
        .update({ status: 'Actif' })
        .eq('id', validateMember.id);
      if (error) throw error;

      setMembers((prev) => prev.map((m) => (m.id === validateMember.id ? { ...m, status: 'Actif' } : m)));
      setPendingCount((c) => Math.max(0, c - 1));
      setValidateMember((prev) => (prev ? { ...prev, status: 'Actif' } : prev));
      setValidateConfirmed(true);

      await logActivity(
        'VALIDATION',
        'MEMBRE',
        `Compte validé et activé pour ${validateMember.first_name} ${validateMember.last_name} (${validateMember.dmk_id})`,
        validateMember.sector || 'N/A'
      );
    } catch (err: any) {
      setValidateError(err.message || 'Erreur lors de la validation du compte.');
    } finally {
      setIsValidating(false);
    }
  };

  const handleDeleteMember = async (id: string) => {
    setActiveDropdown(null);
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer ce membre définitivement ?")) return;
    
    try {
      const member = members.find(m => m.id === id);
      const { error } = await supabase
        .from('members')
        .delete()
        .eq('id', id);
        
      if (error) throw error;
      setMembers(members.filter(m => m.id !== id));
      
      if (member) {
        await logActivity('SUPPRESSION', 'MEMBRE', `Suppression du membre ${member.first_name} ${member.last_name}`, member.sector || 'N/A');
      }
    } catch (err: any) {
      alert("Erreur lors de la suppression.");
    }
  };

  return (
    <div className="space-y-6 relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-card p-6 rounded-2xl border border-border/50 shadow-sm relative overflow-hidden gap-4">
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl"></div>
        <div className="relative z-10">
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Gestion des Membres</h1>
          <p className="text-muted-foreground mt-1 font-medium">Annuaire complet et gestion des rôles de l'association</p>
        </div>
        <button 
          onClick={handleOpenAddModal}
          className="relative z-10 bg-gradient-to-r from-primary to-indigo-600 text-primary-foreground px-5 py-2.5 rounded-xl flex items-center font-semibold shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-300 w-full md:w-auto justify-center"
        >
          <Plus size={20} className="mr-2" />
          Ajouter un Membre
        </button>
      </div>

      {/* Pending Members Banner */}
      {pendingCount > 0 && (
        <div
          className="flex items-center justify-between gap-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl px-5 py-4 cursor-pointer hover:bg-amber-500/15 transition-colors"
          onClick={() => setStatusFilter('En attente')}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
              <Bell size={20} className="text-amber-500 animate-pulse" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-amber-700 dark:text-amber-400">
                {pendingCount} compte{pendingCount > 1 ? 's' : ''} en attente de validation
              </p>
              <p className="text-xs text-amber-600/70 dark:text-amber-500/70 font-medium">
                Cliquez pour afficher et valider les nouvelles inscriptions
              </p>
            </div>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 bg-amber-500 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl shadow">
            <UserCheck size={14} />
            Voir
          </span>
        </div>
      )}

      {/* --- Add/Edit Member Modal --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-md p-4">
          <div className="bg-card w-full max-w-2xl rounded-2xl shadow-2xl border border-border/50 overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-indigo-600"></div>
            <div className="flex items-center justify-between p-5 border-b border-border/50 bg-muted/10">
              <h2 className="text-xl font-bold text-foreground">
                {editingMember ? 'Modifier le Membre' : 'Nouveau Membre'}
              </h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-lg transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveMember} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Prénom *</label>
                  <input required name="first_name" value={formData.first_name} onChange={handleInputChange} type="text" className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Nom *</label>
                  <input required name="last_name" value={formData.last_name} onChange={handleInputChange} type="text" className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Téléphone</label>
                  <input name="phone" value={formData.phone} onChange={handleInputChange} type="tel" className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Email</label>
                  <input name="email" value={formData.email} onChange={handleInputChange} type="email" className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Rôle *</label>
                  <CustomSelect
                    value={formData.role}
                    onChange={(val) => setFormData(prev => ({ ...prev, role: val }))}
                    options={ROLES.map(r => ({ value: r, label: r }))}
                    fullWidth
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Secteur</label>
                  <CustomSelect
                    value={formData.sector}
                    onChange={(val) => setFormData(prev => ({ ...prev, sector: val }))}
                    options={[{ value: '', label: 'Aucun secteur' }, ...SECTORS.map(s => ({ value: s, label: s }))]}
                    fullWidth
                  />
                </div>
              </div>
              
              <div className="pt-4 border-t border-border mt-4">
                <h3 className="text-sm font-semibold text-foreground mb-3">Informations Personnelles & Administratives</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Date de naissance</label>
                    <CustomDatePicker
                      value={formData.birth_date || ''}
                      onChange={(val) => setFormData(prev => ({ ...prev, birth_date: val }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Lieu de naissance</label>
                    <input name="birth_place" value={formData.birth_place || ''} onChange={handleInputChange} type="text" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Profession</label>
                    <input name="profession" value={formData.profession || ''} onChange={handleInputChange} type="text" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none text-sm" />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Adresse complète</label>
                    <input name="address" value={formData.address || ''} onChange={handleInputChange} type="text" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Numéro CNI</label>
                    <input name="cni_number" value={formData.cni_number || ''} onChange={handleInputChange} type="text" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Délivrance CNI</label>
                    <CustomDatePicker
                      value={formData.cni_issue_date || ''}
                      onChange={(val) => setFormData(prev => ({ ...prev, cni_issue_date: val }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Expiration CNI</label>
                    <CustomDatePicker
                      value={formData.cni_expiry_date || ''}
                      onChange={(val) => setFormData(prev => ({ ...prev, cni_expiry_date: val }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Groupe Sanguin</label>
                    <CustomSelect
                      value={formData.blood_type || ''}
                      onChange={(val) => setFormData(prev => ({ ...prev, blood_type: val }))}
                      options={[
                        { value: '', label: 'Non spécifié' },
                        ...([ 'A+','A-','B+','B-','AB+','AB-','O+','O-'].map(v => ({ value: v, label: v }))),
                      ]}
                      fullWidth
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Date d'adhésion</label>
                    <CustomDatePicker
                      value={formData.join_date || ''}
                      onChange={(val) => setFormData(prev => ({ ...prev, join_date: val }))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Sexe</label>
                    <CustomSelect
                      value={formData.gender || ''}
                      onChange={(val) => setFormData(prev => ({ ...prev, gender: val }))}
                      options={[
                        { value: '', label: 'Non spécifié' },
                        { value: 'Masculin', label: 'Masculin' },
                        { value: 'Féminin', label: 'Féminin' },
                      ]}
                      fullWidth
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-border mt-4">
                <h3 className="text-sm font-semibold text-foreground mb-3">Engagements Financiers (Prévisions en FCFA)</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Magal/Gamou</label>
                    <input name="sass_magal" value={formData.sass_magal || ''} onChange={handleInputChange} type="number" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Ziaar</label>
                    <input name="sass_ziaar" value={formData.sass_ziaar || ''} onChange={handleInputChange} type="number" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Keur Serigne Touba</label>
                    <input name="sass_kst" value={formData.sass_kst || ''} onChange={handleInputChange} type="number" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Cahier S. Mountakha</label>
                    <input name="sass_cahier" value={formData.sass_cahier || ''} onChange={handleInputChange} type="number" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Projets</label>
                    <input name="sass_projets" value={formData.sass_projets || ''} onChange={handleInputChange} type="number" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Autres</label>
                    <input name="sass_autres" value={formData.sass_autres || ''} onChange={handleInputChange} type="number" className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-foreground focus:ring-2 focus:ring-primary outline-none" />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-border/50 mt-6 flex justify-end space-x-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 font-medium text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-colors">
                  Annuler
                </button>
                <button type="submit" disabled={isSubmitting} className="bg-gradient-to-r from-primary to-indigo-600 text-primary-foreground font-semibold px-5 py-2.5 rounded-xl flex items-center shadow-md hover:shadow-lg transition-all disabled:opacity-50">
                  {isSubmitting ? <Loader2 size={18} className="animate-spin mr-2" /> : null}
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-card border border-border/50 rounded-2xl shadow-sm flex flex-col">
        <div className="p-5 border-b border-border/50 flex flex-col md:flex-row items-center justify-between gap-4 bg-muted/10">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground opacity-70" size={18} />
            <input 
              type="search" 
              name="dmk_members_search"
              id="dmk_members_search"
              autoComplete="new-password"
              placeholder="Rechercher par nom ou DMK-ID..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-background border border-border/50 rounded-xl text-sm focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none text-foreground placeholder:text-muted-foreground transition-all shadow-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2 w-full md:w-auto pb-2 md:pb-0">
            <CustomSelect
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'Tous les statuts', label: 'Tous les statuts' },
                { value: 'En attente', label: 'En attente', icon: <Clock size={14} className="shrink-0" /> },
                { value: 'Actif', label: 'Actif', icon: <CheckCircle size={14} className="shrink-0" /> },
                { value: 'Inactif', label: 'Inactif', icon: <XCircle size={14} className="shrink-0" /> },
              ]}
            />
            <CustomSelect
              value={roleFilter}
              onChange={setRoleFilter}
              options={[
                { value: 'Tous les rôles', label: 'Tous les rôles', icon: <Users size={14} /> },
                ...ROLES.map(r => ({ value: r, label: r })),
              ]}
            />
            <CustomSelect
              value={sectorFilter}
              onChange={setSectorFilter}
              options={[
                { value: 'Tous les secteurs', label: 'Tous les secteurs', icon: <MapPin size={14} /> },
                ...SECTORS.map(s => ({ value: s, label: s })),
              ]}
            />
            <CustomSelect
              value={sassFilter}
              onChange={setSassFilter}
              options={[
                { value: 'Tous les Sass', label: 'Tous les Sass', icon: <Layers size={14} /> },
                { value: 'Magal/Gamou', label: 'Sass Magal/Gamou' },
                { value: 'Ziaar', label: 'Sass Ziaar' },
                { value: 'Keur S. Touba', label: 'Sass Keur S. Touba' },
                { value: 'Cahier', label: 'Sass Cahier S. Mountakha' },
                { value: 'Projets', label: 'Sass Projets' },
                { value: 'Autres', label: 'Sass Autres' },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
              <Loader2 className="animate-spin mb-4 text-primary" size={32} />
              <p>Chargement des membres depuis Supabase...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-[300px] text-red-500">
              <p>{error}</p>
              <button 
                onClick={fetchMembers}
                className="mt-4 bg-secondary text-foreground px-4 py-2 rounded-md hover:bg-muted"
              >
                Réessayer
              </button>
            </div>
          ) : members.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
              <p>Aucun membre trouvé dans la base de données.</p>
              <p className="text-sm">Cliquez sur "Ajouter un Membre" pour commencer.</p>
            </div>
          ) : (
            (() => {
              const filteredMembers = members; // Filtre côté serveur via Supabase

              return (
                <div className="flex flex-col">
                <table className="w-full text-left text-sm" ref={dropdownRef}>
              <thead className="bg-muted/30 text-muted-foreground font-semibold">
                <tr>
                  <th className="px-6 py-4 uppercase tracking-wider text-[11px]">ID Numérique</th>
                  <th className="px-6 py-4 uppercase tracking-wider text-[11px]">Nom Complet</th>
                  <th className="px-6 py-4 uppercase tracking-wider text-[11px]">Rôle</th>
                  <th className="px-6 py-4 uppercase tracking-wider text-[11px]">Secteur</th>
                  <th className="px-6 py-4 uppercase tracking-wider text-[11px] text-right">Total Engagé</th>
                  <th className="px-6 py-4 uppercase tracking-wider text-[11px]">Statut</th>
                  <th className="px-6 py-4 uppercase tracking-wider text-[11px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 bg-card">
                {filteredMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-primary/10 text-primary border border-primary/20">
                        {member.dmk_id}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-bold text-foreground">{member.first_name} {member.last_name}</td>
                    <td className="px-6 py-4">
                      <span className="flex items-center font-medium">
                        {['Dieuwrigne Darou', 'Trésorier', 'Secrétaire Général', 'Vice-Dieuwrigne', 'Dieuwrigne', 'Administrateur général', 'Membre Bureau'].includes(member.role) ? (
                          <Shield size={14} className="mr-1.5 text-indigo-500" />
                        ) : null}
                        <span className={['Dieuwrigne Darou', 'Trésorier', 'Secrétaire Général', 'Vice-Dieuwrigne', 'Dieuwrigne', 'Administrateur général', 'Membre Bureau'].includes(member.role) ? "text-indigo-600 dark:text-indigo-400 font-semibold" : "text-muted-foreground"}>{member.role === 'Membre Simple' ? 'Membre' : member.role}</span>
                      </span>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground font-medium">{member.sector || '-'}</td>
                    <td className="px-6 py-4 text-right font-bold text-foreground">
                      {((member.sass_magal || 0) + (member.sass_ziaar || 0) + (member.sass_kst || 0) + (member.sass_cahier || 0) + (member.sass_projets || 0) + (member.sass_autres || 0)).toLocaleString('fr-FR')} F
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${
                        member.status === 'Actif'
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400'
                          : member.status === 'En attente'
                          ? 'bg-amber-500/10 text-amber-700 border-amber-500/30 dark:text-amber-400'
                          : 'bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400'
                      }`}>
                        {member.status === 'Actif' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse"></span>}
                        {member.status === 'En attente' && <Clock size={11} className="mr-1.5 animate-pulse" />}
                        {member.status === 'Inactif' && <span className="w-1.5 h-1.5 rounded-full bg-red-500 mr-1.5"></span>}
                        {member.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right relative">
                      <button 
                        onClick={() => setActiveDropdown(activeDropdown === member.id ? null : member.id)}
                        className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-secondary transition-colors"
                      >
                        <MoreVertical size={18} />
                      </button>
                      
                      {/* Dropdown Menu */}
                      {activeDropdown === member.id && (
                        <div className="absolute right-6 top-10 w-52 bg-card border border-border/50 rounded-xl shadow-xl z-10 py-1.5 overflow-hidden backdrop-blur-xl">
                          {member.status === 'En attente' && (
                            <button 
                              className="w-full text-left px-4 py-2 text-sm font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 flex items-center transition-colors"
                              onClick={() => openValidateModal(member)}
                            >
                              <UserCheck size={14} className="mr-2.5 text-amber-500" /> Valider le compte
                            </button>
                          )}
                          <button 
                            className="w-full text-left px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary/80 flex items-center transition-colors"
                            onClick={() => handleOpenEditModal(member)}
                          >
                            <Edit size={14} className="mr-2.5 text-muted-foreground" /> Modifier
                          </button>
                          {member.status !== 'En attente' && (
                            <button 
                              className="w-full text-left px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary/80 flex items-center transition-colors"
                              onClick={() => handleToggleStatus(member.id, member.status)}
                            >
                              <Power size={14} className={`mr-2.5 ${member.status === 'Actif' ? 'text-red-500' : 'text-emerald-500'}`} />
                              {member.status === 'Actif' ? 'Désactiver' : 'Activer'}
                            </button>
                          )}
                          <button 
                            className="w-full text-left px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary/80 flex items-center transition-colors"
                            onClick={() => {
                              setActiveDropdown(null);
                              setResetMember(member);
                              setResetLinkResult(null);
                              setResetError('');
                              setCopiedMsg(false);
                              setResetModalOpen(true);
                            }}
                          >
                            <Key size={14} className="mr-2.5 text-indigo-500" /> Gestion mot de passe oublié
                          </button>
                          <div className="border-t border-border/50 my-1.5"></div>
                          <button 
                            className="w-full text-left px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-500/10 flex items-center transition-colors"
                            onClick={() => handleDeleteMember(member.id)}
                          >
                            <Trash2 size={14} className="mr-2.5" /> Supprimer
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredMembers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">
                      Aucun membre ne correspond à vos filtres.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-border/50 bg-muted/10">
                <p className="text-sm text-muted-foreground font-medium">
                  Page <span className="font-bold text-foreground">{page}</span> sur <span className="font-bold text-foreground">{totalPages}</span>
                </p>
                <div className="flex space-x-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-background border border-border/50 text-foreground hover:bg-secondary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Précédent
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-background border border-border/50 text-foreground hover:bg-secondary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Suivant
                  </button>
                </div>
              </div>
            )}
            </div>
            );
          })()
          )}
        </div>
      </div>
      {/* Success Modal for New Member Credentials */}
      {newMemberCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-card/90 w-full max-w-md rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] border border-white/20 dark:border-white/10 overflow-hidden relative animate-in zoom-in-95 duration-300">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-emerald-400 to-emerald-600 z-10"></div>
            
            <div className="p-8 text-center max-h-[85vh] overflow-y-auto custom-scrollbar">
              <div className="w-20 h-20 bg-gradient-to-br from-emerald-400/20 to-emerald-600/20 text-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-inner border border-emerald-500/20">
                <CheckCircle size={40} strokeWidth={2.5} />
              </div>
              <h2 className="text-2xl font-extrabold text-foreground mb-2">Membre Enregistré !</h2>
              <p className="text-sm font-medium text-muted-foreground mb-6">Transmettez ces identifiants sécurisés au nouveau membre.</p>
              
              <div className="bg-background/60 rounded-2xl p-5 text-left space-y-4 mb-8 border border-border/50 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl -mr-10 -mt-10"></div>
                
                <div className="relative z-10">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Membre</span>
                  <p className="text-foreground font-semibold text-lg">{newMemberCredentials.firstName} {newMemberCredentials.lastName}</p>
                </div>
                <div className="relative z-10">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">ID DMK</span>
                  <p className="text-foreground font-mono font-bold text-primary">{newMemberCredentials.id}</p>
                </div>
                <div className="relative z-10">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Email (Identifiant)</span>
                  <p className="text-foreground font-medium">{newMemberCredentials.email}</p>
                </div>
                <div className="relative z-10">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Mot de passe provisoire</span>
                  <p className="text-foreground font-mono font-medium">{newMemberCredentials.password}</p>
                </div>
                
                <div className="pt-3 mt-2 border-t border-border/50 relative z-10">
                   <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-widest flex items-center">
                     <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-2"></div>
                     {newMemberCredentials.status}
                   </span>
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    const text = `🎉 Bienvenue dans le portail DMK !\n\n👤 Membre : ${newMemberCredentials.firstName} ${newMemberCredentials.lastName}\n🔖 ID DMK : ${newMemberCredentials.id}\n\nVoici vos identifiants de connexion :\n📧 Email : ${newMemberCredentials.email}\n🔑 Mot de passe : ${newMemberCredentials.password}`;
                    navigator.clipboard.writeText(text);
                    alert("Message copié avec succès ! Vous pouvez le coller.");
                  }}
                  className="flex-1 bg-gradient-to-r from-primary to-blue-600 text-white font-bold py-3.5 rounded-xl hover:shadow-lg hover:shadow-primary/25 transition-all flex items-center justify-center active:scale-[0.98]"
                >
                  <Copy size={18} className="mr-2" strokeWidth={2.5} />
                  Copier le message
                </button>
                <button 
                  onClick={() => setNewMemberCredentials(null)}
                  className="flex-1 bg-secondary text-foreground font-bold py-3.5 rounded-xl hover:bg-secondary/80 border border-border/50 transition-colors active:scale-[0.98]"
                >
                  Terminer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Card Gestion mot de passe oublié */}
      {resetModalOpen && resetMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-card w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-border/50 relative animate-in zoom-in-95 duration-200 hide-scrollbar">
            <div className="sticky top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-indigo-500 z-10 pointer-events-none"></div>
            <div className="p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                    <Key size={20} className="text-indigo-500 shrink-0" />
                    Gestion mot de passe oublié
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Générez un mot de passe temporaire valide 24h et envoyez-le directement au membre sur WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Carte d'information du membre */}
              <div className="rounded-xl border border-border/60 bg-secondary/50 p-4 mb-5 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground text-base">
                    {resetMember.first_name} {resetMember.last_name}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary">
                    {resetMember.dmk_id}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-muted-foreground pt-1">
                  <div>
                    <span className="font-semibold text-foreground">Email :</span>{' '}
                    {resetMember.email || <span className="text-red-500">Non renseigné</span>}
                  </div>
                  <div>
                    <span className="font-semibold text-foreground">Téléphone :</span>{' '}
                    {resetMember.phone || <span className="text-amber-500">Non renseigné</span>}
                  </div>
                </div>
                {resetMember.must_change_password && (
                  <div className="pt-2 mt-2 border-t border-border/50 flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    <Clock size={14} className="shrink-0" />
                    <span>
                      Mot de passe temporaire déjà actif
                      {resetMember.temp_password_expires_at
                        ? ` (expire le ${new Date(resetMember.temp_password_expires_at).toLocaleString('fr-FR')})`
                        : ''}
                    </span>
                  </div>
                )}
              </div>

              {resetError && (
                <div className="bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 p-3 rounded-xl text-sm mb-5 border border-red-100 dark:border-red-500/20 font-medium flex items-center gap-2">
                  <XCircle size={16} className="shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              {!resetLinkResult ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4 text-xs text-muted-foreground space-y-1.5">
                    <p className="font-semibold text-foreground">Comment ça fonctionne :</p>
                    <p>• Un <strong>lien personnel sécurisé</strong> valable <strong>24 heures</strong> (usage unique) sera généré.</p>
                    <p>• En cliquant sur le lien depuis WhatsApp, le membre verra ses informations (nom, prénom, email, téléphone).</p>
                    <p>• Il pourra définir et confirmer directement son nouveau mot de passe.</p>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setResetModalOpen(false)}
                      className="px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground rounded-xl transition-colors"
                    >
                      Fermer
                    </button>
                    <button
                      type="button"
                      disabled={isResetting || !resetMember.email}
                      onClick={async () => {
                        setIsResetting(true);
                        setResetError('');
                        try {
                          const API_URL = getApiUrl();
                          const { data: { session: adminSess } } = await supabase.auth.getSession();
                          const response = await fetch(`${API_URL}/api/users/reset-link`, {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              ...(adminSess?.access_token ? { Authorization: `Bearer ${adminSess.access_token}` } : {}),
                            },
                            body: JSON.stringify({ targetUserId: resetMember.id }),
                          });

                          const contentType = response.headers.get('content-type') || '';
                          const data = contentType.includes('application/json') ? await response.json() : null;
                          if (!response.ok) {
                            throw new Error(data?.error || data?.message || `Erreur serveur (${response.status})`);
                          }

                          setResetLinkResult({
                            resetUrl: data.resetUrl,
                            expiresAt: data.expiresAt,
                          });
                          await logActivity('MODIFICATION', 'MEMBRE', `Génération lien de réinitialisation (24h) pour ${resetMember.first_name} ${resetMember.last_name}`);
                          void fetchMembers();
                        } catch (err: any) {
                          setResetError(err.message || 'Erreur réseau.');
                        } finally {
                          setIsResetting(false);
                        }
                      }}
                      className="bg-gradient-to-r from-primary to-indigo-600 text-white px-5 py-2.5 text-sm font-semibold rounded-xl flex items-center gap-2 hover:opacity-90 transition-all disabled:opacity-50 shadow-sm cursor-pointer"
                    >
                      {isResetting ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                      Générer le lien temporaire (24h)
                    </button>
                  </div>
                </div>
              ) : (
                (() => {
                  const expiryFormatted = new Date(resetLinkResult.expiresAt).toLocaleString('fr-FR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const rawPhoneDigits = (resetMember.phone || '').replace(/[^\d]/g, '');
                  const cleanPhone = rawPhoneDigits.startsWith('00') ? rawPhoneDigits.slice(2) : rawPhoneDigits;
                  const waPhone = cleanPhone.length === 9 ? `221${cleanPhone}` : cleanPhone;
                  const waText = [
                    `Assalamu alaykum ${resetMember.first_name} ${resetMember.last_name},`,
                    ``,
                    `Voici votre lien personnel pour choisir un nouveau mot de passe sur DMK Espace Membre :`,
                    ``,
                    `• Prénom & Nom : ${resetMember.first_name} ${resetMember.last_name}`,
                    `• Email : ${resetMember.email}`,
                    ...(resetMember.phone ? [`• Téléphone : ${resetMember.phone}`] : []),
                    `• Validité : 24 heures (jusqu'au ${expiryFormatted})`,
                    ``,
                    `Cliquez directement sur ce lien pour définir votre nouveau mot de passe :`,
                    resetLinkResult.resetUrl,
                    ``,
                    `(Ce lien est personnel et à usage unique.)`,
                  ].join('\n');
                  const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}` : '';

                  return (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                            <CheckCircle size={14} /> Lien temporaire prêt (24h)
                          </span>
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Expire le {expiryFormatted}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 bg-background/80 rounded-lg px-3.5 py-2.5 border border-border/50">
                          <code className="text-xs font-semibold text-foreground truncate">
                            {resetLinkResult.resetUrl}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(resetLinkResult.resetUrl);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
                          >
                            <Copy size={13} /> Copier
                          </button>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                          Message WhatsApp prêt à envoyer
                        </p>
                        <pre className="whitespace-pre-wrap font-sans text-xs bg-secondary/70 border border-border/50 rounded-xl p-3.5 text-foreground leading-relaxed">
                          {waText}
                        </pre>
                      </div>

                      <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-border/50">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(waText);
                            setCopiedMsg(true);
                            setTimeout(() => setCopiedMsg(false), 2000);
                          }}
                          className="w-full sm:w-auto justify-center px-4 py-2.5 text-sm font-semibold bg-secondary hover:bg-muted text-foreground rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <Copy size={15} />
                          {copiedMsg ? 'Message copié !' : 'Copier le message'}
                        </button>
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full sm:w-auto justify-center bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-sm transition-colors"
                          >
                            <img src="/whatsapp_3d.svg" alt="WhatsApp" className="w-5 h-5 shrink-0" />
                            <span>Envoyer sur WhatsApp</span>
                          </a>
                        ) : (
                          <span className="text-xs font-medium text-amber-600 dark:text-amber-400 text-center sm:text-left">
                            Numéro manquant — utilisez « Copier le message »
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* Card Validation du nouveau membre + Partage WhatsApp */}
      {validateModalOpen && validateMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-card w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-border/50 relative animate-in zoom-in-95 duration-200 hide-scrollbar">
            <div className="sticky top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 to-emerald-500 z-10 pointer-events-none"></div>
            <div className="p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                    <UserCheck size={20} className="text-emerald-500 shrink-0" />
                    Validation du nouveau membre
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Vérifiez les informations avant d'activer le compte, puis informez le membre sur WhatsApp en 1 clic.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setValidateModalOpen(false)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Fiche du membre */}
              <div className="rounded-xl border border-border/60 bg-secondary/50 p-4 mb-5 space-y-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-foreground text-base">
                    {validateMember.first_name} {validateMember.last_name}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary whitespace-nowrap">
                    {validateMember.dmk_id}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-muted-foreground pt-1">
                  <div className="truncate">
                    <span className="font-semibold text-foreground">Email :</span>{' '}
                    {validateMember.email || <span className="text-red-500">Non renseigné</span>}
                  </div>
                  <div>
                    <span className="font-semibold text-foreground">Téléphone :</span>{' '}
                    {validateMember.phone || <span className="text-amber-500">Non renseigné</span>}
                  </div>
                  {validateMember.sector && (
                    <div className="sm:col-span-2">
                      <span className="font-semibold text-foreground">Secteur :</span>{' '}
                      {validateMember.sector}
                    </div>
                  )}
                </div>
              </div>

              {validateError && (
                <div className="bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 p-3 rounded-xl text-sm mb-5 border border-red-100 dark:border-red-500/20 font-medium flex items-center gap-2">
                  <XCircle size={16} className="shrink-0" />
                  <span>{validateError}</span>
                </div>
              )}

              {!validateConfirmed ? (
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setValidateModalOpen(false)}
                    className="w-full sm:w-auto px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground rounded-xl transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    disabled={isValidating}
                    onClick={handleConfirmValidateMember}
                    className="w-full sm:w-auto justify-center bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-5 py-2.5 text-sm font-semibold rounded-xl flex items-center gap-2 hover:opacity-90 transition-all disabled:opacity-50 shadow-sm cursor-pointer"
                  >
                    {isValidating ? <Loader2 size={16} className="animate-spin" /> : <UserCheck size={16} />}
                    Valider et activer le compte
                  </button>
                </div>
              ) : (
                (() => {
                  const rawPhoneDigits = (validateMember.phone || '').replace(/[^\d]/g, '');
                  const cleanPhone = rawPhoneDigits.startsWith('00') ? rawPhoneDigits.slice(2) : rawPhoneDigits;
                  const waPhone = cleanPhone.length === 9 ? `221${cleanPhone}` : cleanPhone;

                  const waText = [
                    `Assalamu alaykum ${validateMember.first_name} ${validateMember.last_name},`,
                    ``,
                    `Votre compte sur l'Espace Membre DMK a bien été validé et activé !`,
                    ``,
                    `Voici vos informations de connexion :`,
                    `• Nom complet : ${validateMember.first_name} ${validateMember.last_name}`,
                    `• ID DMK : ${validateMember.dmk_id}`,
                    ...(validateMember.email ? [`• Email de connexion : ${validateMember.email}`] : []),
                    ...(validateMember.phone ? [`• Téléphone : ${validateMember.phone}`] : []),
                    ``,
                    `Vous pouvez dès maintenant vous connecter sur :`,
                    `https://dmksysteme.com`,
                  ].join('\n');

                  const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}` : '';

                  return (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle size={16} className="shrink-0" />
                        <span>Compte validé et activé avec succès !</span>
                      </div>

                      <div>
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                          Message de confirmation prêt à partager
                        </p>
                        <pre className="whitespace-pre-wrap font-sans text-xs bg-secondary/70 border border-border/50 rounded-xl p-3.5 text-foreground leading-relaxed">
                          {waText}
                        </pre>
                      </div>

                      <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-border/50">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(waText);
                            setValidateCopied(true);
                            setTimeout(() => setValidateCopied(false), 2000);
                          }}
                          className="w-full sm:w-auto justify-center px-4 py-2.5 text-sm font-semibold bg-secondary hover:bg-muted text-foreground rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <Copy size={15} />
                          {validateCopied ? 'Message copié !' : 'Copier le message'}
                        </button>
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full sm:w-auto justify-center bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-sm transition-colors"
                          >
                            <img src="/whatsapp_3d.svg" alt="WhatsApp" className="w-5 h-5 shrink-0" />
                            <span>Envoyer sur WhatsApp</span>
                          </a>
                        ) : (
                          <span className="text-xs font-medium text-amber-600 dark:text-amber-400 text-center sm:text-left">
                            Numéro manquant — utilisez « Copier le message »
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Members;
