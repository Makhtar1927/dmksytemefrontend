import { useEffect, useState } from 'react';
import { Send, MessageSquare, AlertTriangle, Loader2, Bell, Flame } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { logActivity } from '../utils/logger';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { getApiUrl } from '../utils/apiUrl';

const Communication = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [history, setHistory] = useState<any[]>([]);
  const [membersList, setMembersList] = useState<any[]>([]);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  
  const [formData, setFormData] = useState({
    type: 'Push Application',
    target_audience: 'Tous les membres',
    content: ''
  });

  const [selectedSector, setSelectedSector] = useState('');
  const [selectedMember, setSelectedMember] = useState('');

  // Triggers Automatiques States (persisted in localStorage)
  const [triggerSass, setTriggerSass] = useState(() => {
    return localStorage.getItem('trigger_relance_sass') !== 'false';
  });
  const [triggerEvent, setTriggerEvent] = useState(() => {
    return localStorage.getItem('trigger_rappel_event') !== 'false';
  });

  const [testPushLoading, setTestPushLoading] = useState(false);
  const [testPushStatus, setTestPushStatus] = useState<string | null>(null);

  const handleFireTestPush = async () => {
    try {
      setTestPushLoading(true);
      setTestPushStatus(null);
      const baseUrl = getApiUrl();
      const { data: { session: s } } = await supabase.auth.getSession();
      const res = await fetch(`${baseUrl}/api/notifications/test-push`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(s?.access_token ? { 'Authorization': `Bearer ${s.access_token}` } : {})
        },
        body: JSON.stringify({
          title: '🔥 Test Push DMK',
          body: 'Test de notification push en direct vers tous les appareils connectés !'
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        const fcmCount = data.summary?.fcm?.success || 0;
        const webCount = data.summary?.webPush?.success || 0;
        setTestPushStatus(`✅ Push envoyé ! (${fcmCount} mobile FCM, ${webCount} web PWA). Résumé : ${data.summary?.fcm?.tokensCount || 0} tokens mobile, ${data.summary?.webPush?.subscriptionsCount || 0} abonnés web.`);
      } else {
        setTestPushStatus(`⚠️ Info serveur : ${data.message || 'Erreur inconnue'}`);
      }
    } catch (err: any) {
      setTestPushStatus(`❌ Erreur connexion serveur : ${err.message}`);
    } finally {
      setTestPushLoading(false);
    }
  };

  const toggleTriggerSass = () => {
    const nextVal = !triggerSass;
    setTriggerSass(nextVal);
    localStorage.setItem('trigger_relance_sass', String(nextVal));
  };

  const toggleTriggerEvent = () => {
    const nextVal = !triggerEvent;
    setTriggerEvent(nextVal);
    localStorage.setItem('trigger_rappel_event', String(nextVal));
  };

  const SECTORS = [
    "Vaisselle", "Café", "Restauration", "Organisation", "Sonorisation",
    "Visuelle", "Bétail", "Cuisine", "Eau & Hygiène", "Protocole",
    "Decoration", "Culturelle", "Conservatoire", "Campagne", "Jayanté Kat yi",
    "Nouveau"
  ];

  const fetchHistory = async () => {
    try {
      setFetching(true);
      const { data, error } = await supabase
        .from('communications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && data) {
        setHistory(data);
      }
    } catch (err) {
      console.error("Erreur historique:", err);
    } finally {
      setFetching(false);
    }
  };

  const fetchMembers = async () => {
    try {
      const { data } = await supabase.from('members').select('id, first_name, last_name, sector, expo_push_token').order('first_name');
      if (data) setMembersList(data);
    } catch (err) {
      console.error("Erreur chargement membres:", err);
    }
  };

  useEffect(() => {
    fetchHistory();
    fetchMembers();

    const channel = supabase
      .channel('communication_admin_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'communications' }, () => fetchHistory())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleDeleteCommunication = async (id: string) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer cette notification de l'historique ?")) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Non connecté");

      const baseUrl = getApiUrl();

      // 1. Suppression directe dans Supabase (instantané et sécurisé)
      const { error: sbErr } = await supabase
        .from('communications')
        .delete()
        .eq('id', id);

      if (sbErr) {
        console.warn("Suppression Supabase directe restreinte, tentative via API backend:", sbErr);
        // 2. Fallback API Backend si RLS restreint
        try {
          const response = await fetch(`${baseUrl}/api/communications/delete`, {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.access_token}`
            },
            body: JSON.stringify({ communicationId: id })
          });

          const result = await response.json();
          if (!response.ok || result.status !== 'success') {
            throw new Error(result.message || "Erreur lors de la suppression backend");
          }
        } catch (fetchErr: any) {
          throw new Error("Impossible de supprimer la communication : " + (sbErr.message || fetchErr.message));
        }
      }

      const commToDelete = history.find(h => h.id === id);
      await logActivity('SUPPRESSION', 'SYSTÈME', `Suppression d'une communication envoyée à: ${commToDelete?.target_audience || 'inconnu'}`);

      await fetchHistory();
    } catch (err: any) {
      console.error("Erreur suppression:", err);
      alert("Erreur lors de la suppression: " + (err.message || "Impossible d'effectuer l'action."));
    }
  };

  const handleUpdateCommunication = async (id: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Non connecté");

      const baseUrl = getApiUrl();

      let success = false;

      // 1. Tentative API Backend
      try {
        const response = await fetch(`${baseUrl}/api/communications/update`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ communicationId: id, content: editContent })
        });

        const result = await response.json();
        if (response.ok && result.status === 'success') {
          success = true;
        }
      } catch (fetchErr) {
        console.warn("Backend API indisponible, tentative modification directe Supabase:", fetchErr);
      }

      // 2. Fallback Supabase direct
      if (!success) {
        const { data: updatedRows, error: sbErr } = await supabase
          .from('communications')
          .update({ content: editContent })
          .eq('id', id)
          .select();
        if (sbErr) throw sbErr;
        if (!updatedRows || updatedRows.length === 0) {
          throw new Error("Impossible de modifier la communication (droits insuffisants ou enregistrement introuvable).");
        }
      }

      const commToUpdate = history.find(h => h.id === id);
      await logActivity('MODIFICATION', 'SYSTÈME', `Modification du message envoyé à: ${commToUpdate?.target_audience || 'inconnu'}`);

      await fetchHistory();
      setEditingId(null);
    } catch (err: any) {
      console.error("Erreur modification:", err);
      alert("Erreur lors de la modification: " + (err.message || "Impossible d'effectuer l'action."));
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.content.trim()) return;
    
    if (formData.target_audience === 'Secteur Spécifique' && !selectedSector) {
      return alert("Veuillez choisir un secteur.");
    }
    if (formData.target_audience === 'Membre Spécifique' && !selectedMember) {
      return alert("Veuillez choisir un membre.");
    }
    
    setLoading(true);
    
    try {
      let audienceLog = formData.target_audience;
      if (formData.target_audience === 'Secteur Spécifique') audienceLog = `Secteur: ${selectedSector}`;
      if (formData.target_audience === 'Membre Spécifique') {
        const m = membersList.find(m => m.id === selectedMember);
        audienceLog = `Membre: ${m ? m.first_name + ' ' + m.last_name : selectedMember}`;
      }

      const notificationTitle = "Nouvelle Alerte DMK 🔔";
      const isPersonal = formData.target_audience === 'Membre Spécifique';

      const { error } = await supabase.from('communications').insert([
        {
          title: notificationTitle,
          type: formData.type,
          target_audience: audienceLog,
          content: formData.content,
          status: 'Envoyé',
          created_by: user?.email || 'Admin',
          recipient_id: isPersonal ? selectedMember : null,
        }
      ]);

      if (error) throw error;

      await logActivity('CRÉATION', 'SYSTÈME', `Envoi d'une communication (${formData.type}) à: ${audienceLog}`);

      // ---------------------------------------------------------
      // ENVOI DES NOTIFICATIONS PUSH MULTIPLATEFORME (FLUTTER + PWA)
      // ---------------------------------------------------------
      const baseUrl = getApiUrl();

      // 1. Déterminer les membres cibles
      let targetMemberIds: string[] | null = null;
      if (formData.target_audience === 'Bureau Uniquement') {
        const bureauRoles = ['Membre Bureau', 'Secrétaire Général', 'Secrétaire Générale', 'Présidence (DG/SG)', 'Dieuwrigne', 'Vice-Dieuwrigne', 'Vice Dieuwrigne', 'Trésorier', 'Trésorier Général', 'Trésorière', 'Sage', 'Commissaire au compte'];
        const { data: bMembers } = await supabase.from('members').select('id').in('role', bureauRoles);
        targetMemberIds = bMembers?.map(m => m.id) || [];
      } else if (formData.target_audience === 'Secteur Spécifique') {
        const { data: sMembers } = await supabase.from('members').select('id').eq('sector', selectedSector);
        targetMemberIds = sMembers?.map(m => m.id) || [];
      } else if (formData.target_audience === 'Membre Spécifique') {
        targetMemberIds = selectedMember ? [selectedMember] : [];
      }

      // Si une audience ciblée est vide, ne pas envoyer de push
      const shouldSkipPush = targetMemberIds !== null && targetMemberIds.length === 0;

      // Récupérer le token admin pour les appels backend sécurisés
      const { data: { session: adminSession } } = await supabase.auth.getSession();
      const authToken = adminSession?.access_token ?? null;
      const makeAuthHeaders = (): Record<string, string> => ({
        'Content-Type': 'application/json',
        ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
      });

      if (!shouldSkipPush) {
        // =========================================================
        // A. ENVOI AUX SMARTPHONES ANDROID / IOS (APP FLUTTER VIA FCM)
        // =========================================================
        try {
          let fcmQuery = supabase.from('members').select('id, fcm_token').not('fcm_token', 'is', null);
          if (targetMemberIds) {
            fcmQuery = fcmQuery.in('id', targetMemberIds);
          }

          const { data: fcmMembers } = await fcmQuery;
          const fcmTokens = fcmMembers?.map(m => m.fcm_token).filter(Boolean) || [];

          if (fcmTokens.length > 0) {
            await fetch(`${baseUrl}/api/notifications/fcm-send`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...makeAuthHeaders() } as Record<string, string>,
              body: JSON.stringify({
                tokens: fcmTokens,
                payload: {
                  title: notificationTitle,
                  body: formData.content,
                  data: {
                    channel: 'alerts',
                    timestamp: Date.now().toString(),
                    audience: audienceLog,
                  }
                }
              }),
            });
          }
        } catch (fcmErr) {
          console.warn("Erreur lors de l'envoi push FCM Flutter:", fcmErr);
        }

        // =========================================================
        // B. ENVOI DES NOTIFICATIONS PUSH WEB (PWA MEMBER-WEB)
        // =========================================================
        try {
          let pushQuery = supabase.from('push_subscriptions').select('member_id, subscription');
          if (targetMemberIds) {
            pushQuery = pushQuery.in('member_id', targetMemberIds);
          }

          const { data: webPushSubs } = await pushQuery;
          const subscriptions = webPushSubs?.map(s => s.subscription) || [];

          if (subscriptions.length > 0) {
            await fetch(`${baseUrl}/api/notifications/web-push-send`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...makeAuthHeaders() } as Record<string, string>,
              body: JSON.stringify({
                subscriptions,
                payload: {
                  title: notificationTitle,
                  body: formData.content,
                  data: {
                    dateOfArrival: Date.now(),
                    primaryKey: '2'
                  }
                }
              }),
            });
          }
        } catch (webPushErr) {
          console.warn("Erreur lors de l'envoi des notifications Web Push PWA:", webPushErr);
        }

        // =========================================================
        // C. ENVOI DE SECOURS EXPO PUSH (Si d'anciens appareils sont présents)
        // =========================================================
        try {
          let expoQuery = supabase.from('members').select('expo_push_token').not('expo_push_token', 'is', null);
          if (targetMemberIds) {
            expoQuery = expoQuery.in('id', targetMemberIds);
          }

          const { data: expoMembers } = await expoQuery;
          const expoTokens = expoMembers?.map(m => m.expo_push_token).filter(Boolean) || [];

          if (expoTokens.length > 0) {
            const messages = expoTokens.map(token => ({
              to: token,
              sound: 'default',
              title: notificationTitle,
              body: formData.content,
              priority: 'high',
              categoryId: 'message',
              channelId: 'default',
            }));

            await fetch(`${baseUrl}/api/notifications/send`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...makeAuthHeaders() } as Record<string, string>,
              body: JSON.stringify(messages),
            });
          }
        } catch (expoErr) {
          console.warn("Erreur Expo fallback:", expoErr);
        }
      }
      // ---------------------------------------------------------

      setFormData({ ...formData, content: '' }); // Reset text
      fetchHistory(); // Refresh history
      
    } catch (err: any) {
      console.error("Erreur d'envoi:", err.message);
      alert("Erreur lors de l'envoi de la notification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-card p-6 rounded-2xl border border-border/50 shadow-sm relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl"></div>
        <div className="relative z-10">
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Centre de Communication</h1>
          <p className="text-muted-foreground mt-1 font-medium">Notifications de l'Application et Système DMK</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border/50 rounded-2xl shadow-sm p-6 relative overflow-hidden">
          <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl"></div>
          <h2 className="text-xl font-bold text-foreground mb-6 flex items-center relative z-10">
            <MessageSquare className="mr-3 text-primary" size={24} />
            Nouvelle Notification Système
          </h2>
          
          <form onSubmit={handleSendMessage} className="space-y-5 relative z-10">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1.5">Type de Message</label>
              <select 
                name="type" 
                value={formData.type} 
                onChange={handleInputChange} 
                className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-foreground focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all shadow-sm cursor-pointer"
              >
                <option value="Push Application">Push Notification (App Mobile)</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1.5">Audience Cible</label>
              <select 
                name="target_audience" 
                value={formData.target_audience} 
                onChange={handleInputChange} 
                className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-foreground focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all shadow-sm cursor-pointer"
              >
                <option value="Tous les membres">Tous les membres (AG, Dahira)</option>
                <option value="Bureau Uniquement">Membres du Bureau uniquement</option>
                <option value="Secteur Spécifique">Secteur spécifique</option>
                <option value="Membre Spécifique">Membre spécifique</option>
                <option value="Retardataires Sass">Retardataires (Sass)</option>
              </select>
            </div>

            {formData.target_audience === 'Secteur Spécifique' && (
              <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                <label className="block text-sm font-semibold text-foreground mb-1.5">Sélectionnez le Secteur</label>
                <select 
                  value={selectedSector} 
                  onChange={(e) => setSelectedSector(e.target.value)} 
                  className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-foreground focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all shadow-sm cursor-pointer"
                >
                  <option value="">-- Choisir un secteur --</option>
                  {SECTORS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}

            {formData.target_audience === 'Membre Spécifique' && (
              <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                <label className="block text-sm font-semibold text-foreground mb-1.5">Sélectionnez le Membre</label>
                <select 
                  value={selectedMember} 
                  onChange={(e) => setSelectedMember(e.target.value)} 
                  className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-foreground focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all shadow-sm cursor-pointer"
                >
                  <option value="">-- Choisir un membre --</option>
                  {membersList.map(m => <option key={m.id} value={m.id}>{m.first_name} {m.last_name} ({m.sector})</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-foreground mb-1.5">Contenu du Message</label>
              <textarea 
                required
                name="content"
                value={formData.content}
                onChange={handleInputChange}
                rows={6}
                className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-foreground focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none resize-none transition-all shadow-sm"
                placeholder="Salam, le prochain dahira se tiendra..."
              ></textarea>
            </div>

            {testPushStatus && (
              <div className="p-3.5 bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl text-xs font-semibold flex items-center">
                {testPushStatus}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-6 border-t border-border/50 mt-6 gap-4 sm:gap-0">
              <div className="flex items-center space-x-3 bg-secondary/50 px-3 py-2.5 rounded-xl border border-border/50">
                <input type="checkbox" id="auto-delete" className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer" defaultChecked />
                <label htmlFor="auto-delete" className="text-sm font-medium text-foreground cursor-pointer">Notification prioritaire</label>
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleFireTestPush}
                  disabled={testPushLoading}
                  className="w-full sm:w-auto bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold px-4 py-3 rounded-xl flex justify-center items-center border border-amber-500/30 transition-all cursor-pointer disabled:opacity-50"
                  title="Envoyer un push test instantané à tous les appareils connectés"
                >
                  {testPushLoading ? <Loader2 size={16} className="animate-spin mr-2" /> : <Flame size={16} className="mr-2" />}
                  Fire Push Test 🔥
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full sm:w-auto bg-gradient-to-r from-primary to-indigo-600 text-primary-foreground font-semibold px-6 py-3 rounded-xl flex justify-center items-center shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {loading ? <Loader2 size={18} className="animate-spin mr-2" /> : <Send size={18} className="mr-2" />}
                  Diffuser l'alerte
                </button>
              </div>
            </div>
          </form>
        </div>

        <div className="space-y-6">
          <div className="bg-card border border-border/50 rounded-2xl shadow-sm p-6">
            <h2 className="text-lg font-bold text-foreground mb-5 flex items-center">
              <Bell className="mr-2.5 text-primary" size={20} />
              Historique des envois
            </h2>
            
            {fetching ? (
              <div className="flex justify-center p-4">
                <Loader2 className="animate-spin text-primary" size={24} />
              </div>
            ) : history.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-6 text-muted-foreground bg-secondary/20 rounded-xl border border-dashed border-border/50">
                <MessageSquare className="opacity-30 mb-2" size={32} />
                <p className="text-sm font-medium">Aucune notification envoyée.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {history.map((item) => (
                  <div key={item.id} className="p-4 bg-background/50 hover:bg-secondary/50 rounded-xl border border-border/50 transition-colors shadow-sm group">
                    <div className="flex justify-between items-start mb-2">
                      <span className={`text-[11px] uppercase tracking-wider font-bold px-2.5 py-1 rounded-md border ${
                        item.type === 'Push Application' ? 'bg-blue-500/10 text-blue-600 border-blue-500/20 dark:text-blue-400' :
                        item.type === 'SMS Urgence' ? 'bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400' :
                        'bg-purple-500/10 text-purple-600 border-purple-500/20 dark:text-purple-400'
                      }`}>
                        {item.type}
                      </span>
                      <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                        {format(new Date(item.created_at), "dd MMM HH:mm", { locale: fr })}
                      </span>
                    </div>
                    
                    {editingId === item.id ? (
                      <div className="mt-2 animate-in fade-in duration-200">
                        <textarea 
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full bg-background border border-primary/50 rounded-lg p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                          rows={3}
                        />
                        <div className="flex justify-end gap-2 mt-2">
                          <button onClick={() => setEditingId(null)} className="text-xs px-3 py-1.5 rounded-lg bg-secondary text-foreground hover:bg-secondary/80 font-medium transition-colors">Annuler</button>
                          <button onClick={() => handleUpdateCommunication(item.id)} className="text-xs px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary/90 font-medium transition-colors">Enregistrer</button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-foreground font-medium line-clamp-2 mt-2 leading-relaxed">{item.content}</p>
                    )}
                    
                    <div className="flex flex-wrap justify-between items-center mt-3 pt-3 border-t border-border/50 gap-y-3 gap-x-2">
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold truncate max-w-[200px]" title={item.target_audience}>{item.target_audience}</span>
                      <div className="flex flex-wrap items-center gap-2 ml-auto">
                        <button onClick={() => { setEditingId(item.id); setEditContent(item.content); }} className="text-[10px] text-blue-500 hover:text-blue-700 font-bold px-2 py-1 bg-blue-500/5 hover:bg-blue-500/10 rounded opacity-0 group-hover:opacity-100 transition-all">Modifier</button>
                        <button onClick={() => handleDeleteCommunication(item.id)} className="text-[10px] text-red-500 hover:text-red-700 font-bold px-2 py-1 bg-red-500/5 hover:bg-red-500/10 rounded opacity-0 group-hover:opacity-100 transition-all">Supprimer</button>
                        <span className="text-[10px] text-emerald-500 font-bold bg-emerald-500/10 px-2 py-1 rounded-full flex items-center whitespace-nowrap">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5"></div> Distribué
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card border border-border/50 rounded-2xl shadow-sm p-6">
            <h2 className="text-lg font-bold text-foreground mb-1 flex items-center">
              <AlertTriangle className="mr-2.5 text-amber-500" size={20} />
              Triggers Automatiques
            </h2>
            <p className="text-xs text-muted-foreground mb-4">Activation des rappels automatiques programmés</p>
            <div className="space-y-3">
              
              {/* Trigger 1: Relance Sass (J-3) */}
              <button
                type="button"
                onClick={toggleTriggerSass}
                className="w-full flex items-center justify-between p-3.5 bg-background border border-border/50 rounded-xl hover:bg-secondary/40 transition-all cursor-pointer group text-left outline-none"
              >
                <div>
                  <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors block">
                    Relance Sass (J-3)
                  </span>
                  <span className={`text-[11px] font-medium transition-colors ${triggerSass ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-muted-foreground'}`}>
                    {triggerSass ? '● Actif (Envoi auto 3j avant)' : '○ Désactivé'}
                  </span>
                </div>
                <div 
                  className={`w-12 h-6.5 rounded-full p-0.5 transition-colors duration-300 shadow-inner flex items-center ${
                    triggerSass ? 'bg-gradient-to-r from-emerald-400 to-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <div 
                    className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-300 ${
                      triggerSass ? 'translate-x-5.5' : 'translate-x-0'
                    }`}
                  ></div>
                </div>
              </button>

              {/* Trigger 2: Rappel Événement (J-1) */}
              <button
                type="button"
                onClick={toggleTriggerEvent}
                className="w-full flex items-center justify-between p-3.5 bg-background border border-border/50 rounded-xl hover:bg-secondary/40 transition-all cursor-pointer group text-left outline-none"
              >
                <div>
                  <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors block">
                    Rappel Événement (J-1)
                  </span>
                  <span className={`text-[11px] font-medium transition-colors ${triggerEvent ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-muted-foreground'}`}>
                    {triggerEvent ? '● Actif (Envoi auto la veille)' : '○ Désactivé'}
                  </span>
                </div>
                <div 
                  className={`w-12 h-6.5 rounded-full p-0.5 transition-colors duration-300 shadow-inner flex items-center ${
                    triggerEvent ? 'bg-gradient-to-r from-emerald-400 to-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <div 
                    className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-300 ${
                      triggerEvent ? 'translate-x-5.5' : 'translate-x-0'
                    }`}
                  ></div>
                </div>
              </button>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Communication;
