import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Filter,
  Loader2,
  ShieldAlert,
  AlertTriangle,
  XCircle,
  Info,
  RefreshCw,
  User,
  Calendar,
  Globe,
  Server,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface SystemLog {
  id: string;
  created_at: string;
  level: 'ERROR' | 'WARNING' | 'SECURITY' | 'INFO' | string;
  source: 'backend' | 'member-web' | 'frontend-admin' | string;
  event_type: string;
  message: string;
  user_email: string | null;
  ip_address: string | null;
  metadata: Record<string, unknown> | null;
}

const LEVELS = ['Tous', 'SECURITY', 'ERROR', 'WARNING', 'INFO'];
const SOURCES = ['Tous', 'backend', 'member-web', 'frontend-admin'];

const SystemLogs = () => {
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Filtres
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('Tous');
  const [sourceFilter, setSourceFilter] = useState('Tous');

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError('');
      const { data, error: fetchError } = await supabase
        .from('system_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300);

      if (fetchError) throw fetchError;
      setLogs((data as SystemLog[]) || []);
    } catch (err: any) {
      console.error('Erreur lors du chargement du journal système:', err.message);
      setError('Impossible de charger le journal système. Vérifiez que la table system_logs existe dans Supabase.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();

    const channel = supabase
      .channel('system_logs_admin_changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'system_logs' }, () => fetchLogs())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Statistiques et détection d'incidents suspects (regroupement par email / IP)
  const stats = useMemo(() => {
    const securityCount = logs.filter((l) => l.level === 'SECURITY').length;
    const errorCount = logs.filter((l) => l.level === 'ERROR').length;
    const warningCount = logs.filter((l) => l.level === 'WARNING').length;

    // Regrouper les échecs de connexion / incidents sécurité répétés (2+ fois)
    const suspectMap = new Map<string, { key: string; count: number; lastAt: string; type: string }>();
    logs.forEach((l) => {
      if (l.level === 'SECURITY' || l.event_type === 'LOGIN_FAILED') {
        const actor = l.user_email || l.ip_address || 'Inconnu';
        const mapKey = `${actor}::${l.event_type}`;
        const existing = suspectMap.get(mapKey);
        if (existing) {
          existing.count += 1;
        } else {
          suspectMap.set(mapKey, {
            key: actor,
            count: 1,
            lastAt: l.created_at,
            type: l.event_type,
          });
        }
      }
    });

    const suspects = Array.from(suspectMap.values())
      .filter((s) => s.count >= 2)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { securityCount, errorCount, warningCount, suspects };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesSearch =
        !q ||
        log.message.toLowerCase().includes(q) ||
        log.event_type.toLowerCase().includes(q) ||
        (log.user_email && log.user_email.toLowerCase().includes(q)) ||
        (log.ip_address && log.ip_address.toLowerCase().includes(q));

      const matchesLevel = levelFilter === 'Tous' || log.level === levelFilter;
      const matchesSource = sourceFilter === 'Tous' || log.source === sourceFilter;

      return matchesSearch && matchesLevel && matchesSource;
    });
  }, [logs, searchQuery, levelFilter, sourceFilter]);

  const getLevelBadge = (level: string) => {
    switch (level) {
      case 'SECURITY':
        return {
          cls: 'bg-rose-500/10 text-rose-600 border-rose-500/20 dark:text-rose-400',
          icon: <ShieldAlert size={13} className="mr-1.5 shrink-0" />,
        };
      case 'ERROR':
        return {
          cls: 'bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400',
          icon: <XCircle size={13} className="mr-1.5 shrink-0" />,
        };
      case 'WARNING':
        return {
          cls: 'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400',
          icon: <AlertTriangle size={13} className="mr-1.5 shrink-0" />,
        };
      default:
        return {
          cls: 'bg-blue-500/10 text-blue-600 border-blue-500/20 dark:text-blue-400',
          icon: <Info size={13} className="mr-1.5 shrink-0" />,
        };
    }
  };

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <div className="bg-card p-6 rounded-2xl border border-border/50 shadow-sm relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl"></div>
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight flex items-center">
              <ShieldAlert className="mr-3 text-rose-500" size={32} />
              Journal Système
            </h1>
            <p className="text-muted-foreground mt-1.5 font-medium">
              Suivi en temps réel des erreurs, exceptions techniques et incidents de sécurité.
            </p>
          </div>
          <button
            onClick={fetchLogs}
            disabled={loading}
            className="inline-flex items-center px-4 py-2.5 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 font-semibold text-sm transition-colors disabled:opacity-50 self-start sm:self-auto"
          >
            <RefreshCw size={16} className={`mr-2 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card p-5 rounded-2xl border border-border/50 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Alertes Sécurité</p>
            <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 mt-1">{stats.securityCount}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <ShieldAlert size={22} />
          </div>
        </div>
        <div className="bg-card p-5 rounded-2xl border border-border/50 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Erreurs Techniques</p>
            <p className="text-2xl font-extrabold text-red-600 dark:text-red-400 mt-1">{stats.errorCount}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center">
            <XCircle size={22} />
          </div>
        </div>
        <div className="bg-card p-5 rounded-2xl border border-border/50 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Avertissements</p>
            <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">{stats.warningCount}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <AlertTriangle size={22} />
          </div>
        </div>
      </div>

      {/* Repeated / Suspicious Activity Panel */}
      {stats.suspects.length > 0 && (
        <div className="bg-rose-500/5 border border-rose-500/20 rounded-2xl p-5">
          <h2 className="text-sm font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center mb-3">
            <ShieldAlert size={16} className="mr-2" />
            Activités suspectes ou répétées détectées
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.suspects.map((s, idx) => (
              <div
                key={`${s.key}-${s.type}-${idx}`}
                className="bg-card/80 border border-rose-500/20 rounded-xl p-3 flex items-center justify-between"
              >
                <div className="min-w-0 pr-2">
                  <p className="text-sm font-bold text-foreground truncate">{s.key}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {s.type} · Dernier : {format(new Date(s.lastAt), 'dd/MM HH:mm', { locale: fr })}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-rose-500 text-white text-xs font-extrabold shrink-0">
                  {s.count}x
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters Area */}
      <div className="bg-card border border-border/50 rounded-2xl shadow-sm p-5 flex flex-col md:flex-row gap-4 relative overflow-hidden">
        <div className="relative flex-1 z-10">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground opacity-70" size={18} />
          <input
            type="text"
            placeholder="Rechercher par message, email, IP ou type d'incident..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-background/50 border border-border/50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3 z-10">
          <div className="flex items-center space-x-2">
            <Filter size={16} className="text-muted-foreground shrink-0" />
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="bg-background/50 border border-border/50 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  Niveau : {lvl}
                </option>
              ))}
            </select>
          </div>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="bg-background/50 border border-border/50 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            {SOURCES.map((src) => (
              <option key={src} value={src}>
                Source : {src}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 p-4 rounded-2xl text-sm font-medium">
          {error}
        </div>
      )}

      {/* Logs List */}
      <div className="bg-card border border-border/50 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center text-muted-foreground">
            <Loader2 className="animate-spin mb-3 text-primary" size={32} />
            <p>Chargement du journal système...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <ShieldAlert size={40} className="mx-auto mb-3 opacity-30" />
            <p className="font-medium">Aucun événement système enregistré pour ces filtres.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {filteredLogs.map((log) => {
              const badge = getLevelBadge(log.level);
              const isExpanded = expandedId === log.id;
              return (
                <div key={log.id} className="p-4 sm:p-5 hover:bg-muted/20 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${badge.cls}`}
                        >
                          {badge.icon}
                          {log.level}
                        </span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-muted text-foreground">
                          <Server size={12} className="mr-1 opacity-70" />
                          {log.source}
                        </span>
                        <span className="text-xs font-mono font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                          {log.event_type}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-foreground break-words">{log.message}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-0.5">
                        <span className="inline-flex items-center">
                          <Calendar size={12} className="mr-1" />
                          {format(new Date(log.created_at), "dd MMM yyyy 'à' HH:mm:ss", { locale: fr })}
                        </span>
                        {log.user_email && (
                          <span className="inline-flex items-center">
                            <User size={12} className="mr-1" />
                            {log.user_email}
                          </span>
                        )}
                        {log.ip_address && (
                          <span className="inline-flex items-center font-mono">
                            <Globe size={12} className="mr-1" />
                            {log.ip_address}
                          </span>
                        )}
                      </div>
                    </div>

                    {log.metadata && (
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : log.id)}
                        className="inline-flex items-center text-xs font-semibold text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg bg-muted/50 self-start lg:self-center shrink-0"
                      >
                        Détails
                        {isExpanded ? <ChevronUp size={14} className="ml-1" /> : <ChevronDown size={14} className="ml-1" />}
                      </button>
                    )}
                  </div>

                  {isExpanded && log.metadata && (
                    <pre className="mt-3 p-3 rounded-xl bg-slate-950 text-slate-100 text-xs overflow-x-auto font-mono">
                      {JSON.stringify(log.metadata, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default SystemLogs;
