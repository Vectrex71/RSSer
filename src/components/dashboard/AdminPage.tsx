import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '../../hooks/useTranslation';
import { useSettings } from '../../context/SettingsContext';
import { useParams, useNavigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth, storage } from '../../lib/firebase';
import { collection, getDocs, getDoc, updateDoc, doc, deleteDoc, query, orderBy, addDoc, limit, where, setDoc, writeBatch } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Loader2, Edit3, X, Upload, Trash2, Search, Filter, Settings, Youtube, Podcast, Radio, Rss, AlertTriangle, RefreshCw, Play, Globe, CheckCheck, Megaphone, Send, Bold, Italic, List as ListIcon, ListOrdered, Heading1, Heading2, Quote, Underline as UnderlineIcon, Pilcrow, Calendar, Image as ImageIcon, Mail, Check, Sparkles, MessageSquare, Reply } from 'lucide-react';
import { useMedia } from '../../context/MediaContext';
import { FEED_CATEGORIES } from '../../lib/constants';
import { tr } from '../../lib/t';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import { createAnnouncement, fetchAnnouncements, Announcement, retranslateAnnouncement } from '../../services/announcementService';
import { testGeminiConnection, translateContent } from '../../services/geminiService';
import { generateDefaultSources } from '../../lib/defaultSources';
import { useModal } from '../../context/ModalContext';
import { isAdminEmail } from '../../lib/admin';
import { processImageFile } from '../../lib/imageUtils';

const AdminMenuBar = ({ editor }: { editor: any }) => {
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark';

  if (!editor) return null;

  const btnClass = (isActive: boolean) => 
    `p-2 rounded-lg transition-colors ${isActive ? (isDark ? 'bg-orange-500/20 text-orange-500' : 'bg-orange-100 text-orange-700') : (isDark ? 'text-white/70 hover:bg-white/10 hover:text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900')}`;

  return (
    <div className="flex flex-wrap gap-1 justify-center py-1">
      <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={btnClass(editor.isActive('bold'))} title={tr(settings.language, 'Bold', 'Fettschrift')}>
        <Bold className="w-4 h-4" />
      </button>
      <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={btnClass(editor.isActive('italic'))} title={tr(settings.language, 'Italic', 'Kursiv')}>
        <Italic className="w-4 h-4" />
      </button>
      <button type="button" onClick={() => editor.chain().focus().toggleUnderline().run()} className={btnClass(editor.isActive('underline'))} title={tr(settings.language, 'Underline', 'Unterstrichen')}>
        <UnderlineIcon className="w-4 h-4" />
      </button>
      <div className={`w-px h-6 mx-1 self-center ${isDark ? 'bg-white/10' : 'bg-gray-300'}`}></div>
      <button type="button" onClick={() => editor.chain().focus().setParagraph().run()} className={btnClass(editor.isActive('paragraph'))} title={tr(settings.language, 'Normal text', 'Normaler Text')}>
        <Pilcrow className="w-4 h-4" />
      </button>
      <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={btnClass(editor.isActive('heading', { level: 1 }))} title={tr(settings.language, 'Heading 1', 'Überschrift 1')}>
        <Heading1 className="w-4 h-4" />
      </button>
      <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btnClass(editor.isActive('heading', { level: 2 }))} title={tr(settings.language, 'Heading 2', 'Überschrift 2')}>
        <Heading2 className="w-4 h-4" />
      </button>
      <div className={`w-px h-6 mx-1 self-center ${isDark ? 'bg-white/10' : 'bg-gray-300'}`}></div>
      <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btnClass(editor.isActive('bulletList'))} title={tr(settings.language, 'Bullet list', 'Aufzählungsliste')}>
        <ListIcon className="w-4 h-4" />
      </button>
      <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btnClass(editor.isActive('orderedList'))} title={tr(settings.language, 'Numbered list', 'Nummerierte Liste')}>
        <ListOrdered className="w-4 h-4" />
      </button>
      <button type="button" onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btnClass(editor.isActive('blockquote'))} title={tr(settings.language, 'Quote', 'Zitat')}>
        <Quote className="w-4 h-4" />
      </button>
    </div>
  );
};

export function AdminPage() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { setPlayingAudio } = useMedia();
  const { showAlert, showConfirm } = useModal();
  const isDark = settings.theme === 'dark';
  const { category: routeCategory } = useParams<{category?: string}>();
  const typeFilter = routeCategory || 'feeds';
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [sources, setSources] = useState<any[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [alerts, setAlerts] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isPublishingAnnouncement, setIsPublishingAnnouncement] = useState(false);
  const [isTestingAI, setIsTestingAI] = useState(false);
  const [testResult, setTestResult] = useState<{success: boolean, message: string} | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);
  const [isImportingCatalog, setIsImportingCatalog] = useState(false);
  const [catalogImportProgress, setCatalogImportProgress] = useState<{ current: number; total: number; percent: number } | null>(null);

  const [messages, setMessages] = useState<any[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messageFilter, setMessageFilter] = useState<'all' | 'support' | 'wishes' | 'newsletter'>('all');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (isAdminEmail(user?.email)) {
        setIsAdmin(true);
        // Trigger data fetches once we know we are admin
        fetchAlerts();
        loadAnnouncements();
        fetchMessages();
      } else {
        setIsAdmin(false);
        if (user) navigate('/');
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [navigate]);

  useEffect(() => {
    if (isAdmin) {
      if (typeFilter === 'messages') {
        fetchMessages();
      } else if (typeFilter !== 'news') {
        fetchSources(typeFilter);
      }
    }
  }, [typeFilter, isAdmin]);

  const fetchMessages = async () => {
    setLoadingMessages(true);
    try {
      const q = query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => {
        const data = d.data();
        let dateObj = new Date();
        if (data.createdAt?.toDate) {
          dateObj = data.createdAt.toDate();
        } else if (data.createdAt) {
          dateObj = new Date(data.createdAt);
        }
        const dateLocale = settings.language === 'en' ? 'en-US' : settings.language === 'fr' ? 'fr-FR' : settings.language === 'es' ? 'es-ES' : 'de-CH';
        return {
          id: d.id,
          ...data,
          formattedDate: isNaN(dateObj.getTime()) ? '' : dateObj.toLocaleString(dateLocale, { dateStyle: 'medium', timeStyle: 'short' })
        };
      });
      setMessages(list);
    } catch (e) {
      console.error("Error fetching messages:", e);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleToggleMessageStatus = async (msgId: string, currentStatus: string) => {
    try {
      const nextStatus = currentStatus === 'new' ? 'read' : currentStatus === 'read' ? 'resolved' : 'new';
      await updateDoc(doc(db, 'messages', msgId), { status: nextStatus });
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, status: nextStatus } : m));
    } catch (e) {
      console.error("Error updating message status:", e);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    const confirmed = await showConfirm(
      tr(settings.language, 'Are you sure you want to permanently delete this message?', 'Möchtest du diese Nachricht wirklich unwiderruflich löschen?'),
      tr(settings.language, 'Delete message', 'Nachricht löschen'),
      tr(settings.language, 'Delete', 'Löschen')
    );
    if (!confirmed) return;
    try {
      await deleteDoc(doc(db, 'messages', msgId));
      setMessages(prev => prev.filter(m => m.id !== msgId));
      await showAlert(tr(settings.language, 'Message deleted.', 'Nachricht gelöscht.'), tr(settings.language, 'Success', 'Erfolg'));
    } catch (e) {
      console.error("Error deleting message:", e);
      await showAlert(tr(settings.language, 'Error deleting message.', 'Fehler beim Löschen der Nachricht.'), tr(settings.language, 'Error', 'Fehler'));
    }
  };

  const loadAnnouncements = async () => {
    try {
      const all = await fetchAnnouncements();
      setAnnouncements(all);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRetranslate = async (ann: Announcement) => {
    const confirmed = await showConfirm(
      tr(settings.language, 'Are you sure you want to retranslate this announcement into all languages?', 'Möchtest du diese Ankündigung wirklich erneut in alle Sprachen übersetzen lassen?'),
      tr(settings.language, 'Retranslate announcement', 'Ankündigung neu übersetzen'),
      tr(settings.language, 'Retranslate', 'Neu übersetzen')
    );
    if (!confirmed) return;
    
    setIsPublishingAnnouncement(true);
    try {
      await retranslateAnnouncement(ann.id, ann.content.de);
      await showAlert(tr(settings.language, 'The announcement was successfully retranslated!', 'Die Ankündigung wurde erfolgreich neu übersetzt!'), tr(settings.language, 'Success', 'Erfolg'));
      loadAnnouncements();
    } catch (err: any) {
      console.error(err);
      await showAlert(tr(settings.language, 'Error translating: {msg}', 'Fehler beim Übersetzen: {msg}').replace('{msg}', err.message || ''), tr(settings.language, 'Error', 'Fehler'));
    } finally {
      setIsPublishingAnnouncement(false);
    }
  };

  const handlePublishAnnouncement = async () => {
    if (!editor) return;
    
    // First, save the current editor's HTML to the active language's state
    const currentHtml = editor.getHTML();
    let currentDe = htmlDe;
    let currentEn = htmlEn;
    let currentFr = htmlFr;
    let currentEs = htmlEs;

    if (activeLang === 'de') { currentDe = currentHtml; setHtmlDe(currentHtml); }
    else if (activeLang === 'en') { currentEn = currentHtml; setHtmlEn(currentHtml); }
    else if (activeLang === 'fr') { currentFr = currentHtml; setHtmlFr(currentHtml); }
    else if (activeLang === 'es') { currentEs = currentHtml; setHtmlEs(currentHtml); }

    if (!currentDe || currentDe === '<p></p>' || currentDe === '<p></p>\n') {
      await showAlert(tr(settings.language, 'Please fill in the German text first before publishing.', 'Bitte fülle zuerst den deutschen Text aus, bevor du veröffentlichst.'), tr(settings.language, 'Text required', 'Text erforderlich'));
      return;
    }
    
    const confirmed = await showConfirm(
      tr(settings.language, 'Publish the announcement now? Missing translations will be generated automatically via Gemini AI.', 'Möchtest du die Ankündigung jetzt veröffentlichen? Fehlende Übersetzungen werden automatisch per Gemini-KI generiert.'),
      tr(settings.language, 'Publish announcement', 'Ankündigung veröffentlichen'),
      tr(settings.language, 'Publish now', 'Jetzt veröffentlichen')
    );
    if (!confirmed) {
      return;
    }

    setIsPublishingAnnouncement(true);
    try {
      let en = currentEn || '';
      let fr = currentFr || '';
      let es = currentEs || '';
      
      const needsTranslation = (!en || en === '<p></p>') || (!fr || fr === '<p></p>') || (!es || es === '<p></p>');
      
      if (needsTranslation) {
        try {
          const targetLangs = [];
          if (!en || en === '<p></p>') targetLangs.push('en');
          if (!fr || fr === '<p></p>') targetLangs.push('fr');
          if (!es || es === '<p></p>') targetLangs.push('es');
          
          const translations = await translateContent(currentDe, targetLangs);
          if (translations.en) en = translations.en;
          if (translations.fr) fr = translations.fr;
          if (translations.es) es = translations.es;
        } catch (aiErr: any) {
          console.error("AI Translation failed during publish:", aiErr);
          await showAlert(
            tr(settings.language, 'AI translation failed: {msg}. The announcement will be published in German (or with existing texts) only.', 'KI-Übersetzung fehlgeschlagen: {msg}. Die Ankündigung wird nur auf Deutsch (oder mit bestehenden Texten) veröffentlicht.').replace('{msg}', aiErr.message || ''),
            tr(settings.language, 'Notice', 'Hinweis')
          );
          en = en || currentDe;
          fr = fr || currentDe;
          es = es || currentDe;
        }
      }

      await createAnnouncement({
        de: currentDe,
        en,
        fr,
        es
      });
      
      // Clear all
      setHtmlDe('');
      setHtmlEn('');
      setHtmlFr('');
      setHtmlEs('');
      editor.commands.clearContent();
      
      // Reload list
      const all = await fetchAnnouncements();
      setAnnouncements(all);
      
      await showAlert(tr(settings.language, 'The announcement was published successfully!', 'Die Ankündigung wurde erfolgreich veröffentlicht!'), tr(settings.language, 'Success', 'Erfolg'));
    } catch (err: any) {
      console.error(err);
      await showAlert(tr(settings.language, 'Error: {msg}', 'Fehler: {msg}').replace('{msg}', err.message || ''), tr(settings.language, 'Error', 'Fehler'));
    } finally {
      setIsPublishingAnnouncement(false);
    }
  };

  const handleTestAI = async () => {
    setIsTestingAI(true);
    setTestResult(null);
    try {
      const response = await testGeminiConnection();
      setTestResult({ 
        success: true, 
        message: tr(settings.language, 'Success! Gemini responded: "{response}"', 'Erfolg! Gemini hat geantwortet: "{response}"').replace('{response}', response)
      });
    } catch (err: any) {
      setTestResult({ success: false, message: tr(settings.language, 'Error: {msg}', 'Fehler: {msg}').replace('{msg}', err.message || '') });
    } finally {
      setIsTestingAI(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    const confirmed = await showConfirm(
      tr(settings.language, 'Are you sure you want to permanently delete this announcement?', 'Möchtest du diese Ankündigung wirklich unwiderruflich löschen?'),
      tr(settings.language, 'Delete announcement', 'Ankündigung löschen'),
      tr(settings.language, 'Delete', 'Löschen')
    );
    if (!confirmed) return;
    try {
      await deleteDoc(doc(db, 'announcements', id));
      setAnnouncements(prev => prev.filter(a => a.id !== id));
      await showAlert(tr(settings.language, 'The announcement has been deleted.', 'Die Ankündigung wurde gelöscht.'), tr(settings.language, 'Success', 'Erfolg'));
    } catch (err) {
      console.error(err);
      await showAlert(tr(settings.language, 'Error deleting announcement.', 'Fehler beim Löschen der Ankündigung.'), tr(settings.language, 'Error', 'Fehler'));
    }
  };

  const [activeLang, setActiveLang] = useState<'de' | 'en' | 'fr' | 'es'>('de');
  const [htmlDe, setHtmlDe] = useState('');
  const [htmlEn, setHtmlEn] = useState('');
  const [htmlFr, setHtmlFr] = useState('');
  const [htmlEs, setHtmlEs] = useState('');

  const editor = useEditor({
    extensions: [StarterKit, Underline, Placeholder.configure({ placeholder: tr(settings.language, 'Write announcement content...', 'Inhalt der Ankündigung schreiben...') })],
    editorProps: {
      attributes: {
        class: `prose prose-sm ${isDark ? 'prose-invert' : ''} max-w-none focus:outline-none min-h-[300px] px-8 py-6 font-medium leading-relaxed`,
      },
    },
  });

  const handleLangChange = (newLang: 'de' | 'en' | 'fr' | 'es') => {
    if (!editor) return;
    
    // Save current editor HTML to state of the outgoing language
    const currentHtml = editor.getHTML();
    if (activeLang === 'de') setHtmlDe(currentHtml);
    else if (activeLang === 'en') setHtmlEn(currentHtml);
    else if (activeLang === 'fr') setHtmlFr(currentHtml);
    else if (activeLang === 'es') setHtmlEs(currentHtml);

    // Swap active language tab
    setActiveLang(newLang);

    // Retrieve and set the state of the incoming language
    let targetHtml = '';
    if (newLang === 'de') targetHtml = htmlDe;
    else if (newLang === 'en') targetHtml = htmlEn;
    else if (newLang === 'fr') targetHtml = htmlFr;
    else if (newLang === 'es') targetHtml = htmlEs;

    editor.commands.setContent(targetHtml || '<p></p>');
  };

  const [editingSource, setEditingSource] = useState<any>(null);
  const [isAddingSource, setIsAddingSource] = useState(false);
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editUploading, setEditUploading] = useState(false);

  const fetchAlerts = async () => {
    try {
      const res = await fetch('/api/alerts');
      if (res.ok) {
        const data = await res.json();
        setAlerts(data);
      }
    } catch(e) {
      console.error('Failed to fetch alerts', e);
    }
  };

  const clearAlerts = async () => {
    try {
      await fetch('/api/alerts', { method: 'DELETE' });
      setAlerts([]);
    } catch(e) {
      console.error('Failed to clear alerts', e);
    }
  };

  const fetchSources = async (targetType?: string) => {
    const currentType = targetType || typeFilter;
    if (currentType === 'news') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const q = query(
        collection(db, 'publicSources'),
        where('type', '==', currentType),
        limit(300)
      );
      const snaps = await getDocs(q);
      const data = snaps.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a: any, b: any) => (a.title || '').localeCompare(b.title || ''));
      setSources(data);
    } catch (e) {
      console.error(e);
      await showAlert(tr(settings.language, 'Error loading sources. Do you have administrator permissions?', 'Fehler beim Laden der Quellen. Hast du Administrator-Rechte?'), tr(settings.language, 'Access error', 'Zugriffsfehler'));
    } finally {
      setLoading(false);
    }
  };

  const handleSyncDefaultSources = async () => {
    setIsSyncing(true);
    try {
      const addedCount = await generateDefaultSources();
      await showAlert(tr(settings.language, '{count} new default sources were added successfully and existing entries were updated!', '{count} neue Standard-Quellen wurden erfolgreich hinzugefügt und bestehende Einträge wurden aktualisiert!').replace('{count}', String(addedCount)), tr(settings.language, 'Sync successful', 'Synchronisation erfolgreich'));
      fetchSources(typeFilter);
    } catch (e: any) {
      console.error(e);
      await showAlert(tr(settings.language, 'Sync error: {msg}', 'Fehler bei der Synchronisation: {msg}').replace('{msg}', e.message || ''), tr(settings.language, 'Error', 'Fehler'));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleImportMikeStreetyCatalog = async () => {
    const confirmed = await showConfirm(
      tr(settings.language, 'Do you want to import all 6,631 feeds and podcasts from Mike Streety into the Firestore database (publicSources)? Existing sources will be updated.', 'Möchtest du alle 6.631 Feeds und Podcasts von Mike Streety in die Firestore-Datenbank (publicSources) importieren? Bereits vorhandene Quellen werden aktualisiert.'),
      tr(settings.language, 'Import Mike Streety catalog', 'Mike Streety Katalog importieren'),
      tr(settings.language, 'Import now', 'Jetzt importieren')
    );
    if (!confirmed) return;

    setIsImportingCatalog(true);
    setCatalogImportProgress({ current: 0, total: 6631, percent: 0 });

    try {
      const catalogModule = await import('../../data/externalCatalog.json');
      const allItems: any[] = catalogModule.default || catalogModule;

      const total = allItems.length;
      let addedCount = 0;
      let batch = writeBatch(db);
      let batchCount = 0;

      for (let i = 0; i < total; i++) {
        const item = allItems[i];
        if (!item || !item.url) continue;

        const docId = `ext-${item.type || 'src'}-${encodeURIComponent(item.url).replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 100)}`;
        const docRef = doc(db, 'publicSources', docId);

        batch.set(docRef, {
          title: item.title,
          url: item.url,
          htmlUrl: item.htmlUrl || null,
          description: item.description || null,
          category: item.category || 'Allgemein',
          type: item.type || 'feeds',
          language: item.language || 'en',
          imageUrl: item.imageUrl || null,
          faviconUrl: item.faviconUrl || null,
          sourceOrigin: 'subscribeto.mikestreety.co.uk',
          createdAt: new Date().toISOString()
        }, { merge: true });

        batchCount++;
        addedCount++;

        if (batchCount >= 400) {
          await batch.commit();
          batch = writeBatch(db);
          batchCount = 0;
          const currentProgress = i + 1;
          setCatalogImportProgress({
            current: currentProgress,
            total,
            percent: Math.round((currentProgress / total) * 100)
          });
        }
      }

      if (batchCount > 0) {
        await batch.commit();
      }

      setCatalogImportProgress(null);
      await showAlert(tr(settings.language, 'Success! {count} sources have been transferred to the Firestore database.', 'Erfolgreich! {count} Quellen wurden in die Firestore-Datenbank übertragen.').replace('{count}', String(addedCount)), tr(settings.language, 'Import complete', 'Import abgeschlossen'));
      fetchSources(typeFilter);
    } catch (e: any) {
      console.error("Catalog import error:", e);
      setCatalogImportProgress(null);
      await showAlert(tr(settings.language, 'Error importing: {msg}', 'Fehler beim Importieren: {msg}').replace('{msg}', e.message || String(e)), tr(settings.language, 'Error', 'Fehler'));
    } finally {
      setIsImportingCatalog(false);
      setCatalogImportProgress(null);
    }
  };

  const handleCleanupSources = async () => {
    const confirmed = await showConfirm(
      tr(settings.language, 'Are you sure you want to delete all broken sources from the database? This checks all sources and removes those that are unreachable or return errors (like 404).', 'Bist du sicher, dass du alle fehlerhaften Quellen aus der Datenbank löschen möchtest? Dies überprüft alle Quellen und entfernt diejenigen, die nicht erreichbar sind oder Fehler (wie 404) zurückgeben.'),
      tr(settings.language, 'Clean up database', 'Datenbank bereinigen'),
      tr(settings.language, 'Clean up now', 'Jetzt bereinigen')
    );
    if (!confirmed) {
      return;
    }
    
    setIsCleaning(true);
    try {
      const response = await fetch('/api/admin/cleanup-sources', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(tr(settings.language, 'Server error: {status}', 'Server-Fehler: {status}').replace('{status}', String(response.status)));
      }
      
      const data = await response.json();
      if (data.success) {
        await showAlert(data.message || tr(settings.language, '{count} broken sources were deleted.', '{count} fehlerhafte Quellen wurden gelöscht.').replace('{count}', String(data.deletedCount || 0)), tr(settings.language, 'Cleanup complete', 'Bereinigung abgeschlossen'));
        fetchSources(typeFilter); // reload list
      } else {
        await showAlert(tr(settings.language, 'Error: {msg}', 'Fehler: {msg}').replace('{msg}', data.message || tr(settings.language, 'Unknown error', 'Unbekannter Fehler')), tr(settings.language, 'Error', 'Fehler'));
      }
    } catch (e: any) {
      console.error(e);
      await showAlert(tr(settings.language, 'Error during database cleanup: {msg}', 'Fehler bei der Datenbank-Bereinigung: {msg}').replace('{msg}', e.message || ''), tr(settings.language, 'Error', 'Fehler'));
    } finally {
      setIsCleaning(false);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditUploading(true);
    try {
      let imageUrl = '';
      if (editFile) {
        imageUrl = await processImageFile(editFile, 512);
      }

      await addDoc(collection(db, 'publicSources'), {
        title: editingSource.title || '',
        url: editingSource.url || '',
        category: editingSource.category || '',
        type: editingSource.type || 'feeds',
        language: editingSource.language || 'de',
        imageUrl: imageUrl,
      });
      
      await fetchSources(typeFilter);
      
      setEditingSource(null);
      setIsAddingSource(false);
      setEditFile(null);
    } catch (err: any) {
      console.error(err);
      await showAlert(tr(settings.language, 'Error adding source: {msg}', 'Fehler beim Hinzufügen der Quelle: {msg}').replace('{msg}', err.message || tr(settings.language, 'Unknown error', 'Unbekannter Fehler')), tr(settings.language, 'Error', 'Fehler'));
    } finally {
      setEditUploading(false);
    }
  };
    
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSource) return;
    setEditUploading(true);
    try {
      let finalImageUrl = (editingSource.imageUrl || '').trim();
      if (editFile) {
        finalImageUrl = await processImageFile(editFile, 512);
      }
      
      const updateData: any = {
        title: (editingSource.title || '').trim(),
        url: (editingSource.url || '').trim(),
        category: editingSource.category || '',
        type: editingSource.type || 'feeds',
        language: editingSource.language || 'de',
        imageUrl: finalImageUrl,
        customImageUrl: finalImageUrl
      };
      
      if (editingSource.type === 'radio') {
        updateData.faviconUrl = finalImageUrl;
      }

      let targetDocRef = doc(db, 'publicSources', editingSource.id);
      let docExists = false;

      if (!editingSource.id.startsWith('default-')) {
        try {
          const snap = await getDoc(targetDocRef);
          docExists = snap.exists();
        } catch (e) {
          console.warn('Check doc existence error in admin:', e);
        }
      }

      if (!docExists && editingSource.url) {
        try {
          const q = query(collection(db, 'publicSources'), where('url', '==', editingSource.url));
          const snap = await getDocs(q);
          if (!snap.empty) {
            targetDocRef = snap.docs[0].ref;
            docExists = true;
          }
        } catch (e) {
          console.warn('Query publicSources by URL in admin:', e);
        }
      }

      if (docExists) {
        await setDoc(targetDocRef, updateData, { merge: true });
      } else {
        const newDoc = await addDoc(collection(db, 'publicSources'), {
          ...updateData,
          addedAt: new Date().toISOString()
        });
        targetDocRef = newDoc;
      }

      // Also update any matching feeds or radio stations for currently logged in user
      if (auth.currentUser && updateData.url) {
        try {
          const uFeedsQ = query(collection(db, 'users', auth.currentUser.uid, 'feeds'), where('url', '==', updateData.url));
          const uSnap = await getDocs(uFeedsQ);
          for (const uDoc of uSnap.docs) {
            await setDoc(uDoc.ref, {
              imageUrl: finalImageUrl,
              customImageUrl: finalImageUrl,
              title: updateData.title || uDoc.data().title
            }, { merge: true });
          }
          const uRadioQ = query(collection(db, 'users', auth.currentUser.uid, 'radioStations'), where('url', '==', updateData.url));
          const rSnap = await getDocs(uRadioQ);
          for (const rDoc of rSnap.docs) {
            await setDoc(rDoc.ref, {
              imageUrl: finalImageUrl,
              faviconUrl: finalImageUrl,
              customImageUrl: finalImageUrl,
              title: updateData.title || rDoc.data().title
            }, { merge: true });
          }
        } catch (subErr) {
          console.warn('Error updating user subscriptions:', subErr);
        }
      }
      
      setSources(sources.map(s => (s.id === editingSource.id || (s.url && s.url === editingSource.url)) ? { ...s, ...updateData, id: targetDocRef.id } : s));
      
      setEditingSource(null);
      setEditFile(null);
      await showAlert(tr(settings.language, 'The source and cover have been updated successfully.', 'Die Quelle und das Cover wurden erfolgreich aktualisiert.'), tr(settings.language, 'Success', 'Erfolg'));
    } catch (err: any) {
      console.error(err);
      await showAlert(tr(settings.language, 'Error saving source: {msg}', 'Fehler beim Speichern der Quelle: {msg}').replace('{msg}', err.message || tr(settings.language, 'Unknown error', 'Unbekannter Fehler')), tr(settings.language, 'Error', 'Fehler'));
    } finally {
      setEditUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const sourceToDelete = sources.find(s => s.id === id);
    const confirmed = await showConfirm(
      tr(settings.language, 'Are you sure you want to permanently delete this source from the global database?', 'Möchtest du diese Quelle wirklich dauerhaft aus der globalen Datenbank löschen?'),
      tr(settings.language, 'Delete source', 'Quelle löschen'),
      tr(settings.language, 'Delete', 'Löschen')
    );
    if (!confirmed) return;
    try {
      // 1. Delete the doc from Firestore
      await deleteDoc(doc(db, 'publicSources', id));

      // 2. Clean up any duplicate doc with the same URL
      if (sourceToDelete?.url) {
        try {
          const qUrl = query(collection(db, 'publicSources'), where('url', '==', sourceToDelete.url));
          const snap = await getDocs(qUrl);
          for (const d of snap.docs) {
            await deleteDoc(d.ref);
          }
        } catch (_) {}
      }

      // 3. Update active state
      setSources(sources.filter(s => s.id !== id && (!sourceToDelete?.url || s.url !== sourceToDelete.url)));

      // 4. Update public sources cache
      try {
        const raw = localStorage.getItem('rsser_public_sources_cache');
        if (raw) {
          const cached = JSON.parse(raw);
          if (Array.isArray(cached)) {
            const next = cached.filter((s: any) => s.id !== id && (!sourceToDelete?.url || s.url !== sourceToDelete.url));
            localStorage.setItem('rsser_public_sources_cache', JSON.stringify(next));
          }
        }
      } catch (_) {}

      await showAlert(tr(settings.language, 'The source was deleted permanently.', 'Die Quelle wurde dauerhaft gelöscht.'), tr(settings.language, 'Success', 'Erfolg'));
    } catch (e) {
      console.error(e);
      await showAlert(tr(settings.language, 'Error deleting source.', 'Fehler beim Löschen der Quelle.'), tr(settings.language, 'Error', 'Fehler'));
    }
  };

  const filteredSources = sources.filter(s => {
    if (s.type !== typeFilter) return false;
    if (categoryFilter && s.category !== categoryFilter) return false;
    if (languageFilter && s.language !== languageFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const title = s.title?.toLowerCase() || '';
      const url = s.url?.toLowerCase() || '';
      const category = s.category?.toLowerCase() || '';
      return title.includes(q) || url.includes(q) || category.includes(q);
    }
    return true;
  });

  if (loading) {
    return (
      <div className="flex-1 p-6 md:p-8 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex-1 p-6 md:p-8 flex items-center justify-center">
        <div className={`p-8 text-center rounded-2xl border max-w-md w-full ${isDark ? 'border-red-500/30 bg-red-500/10' : 'border-red-200 bg-red-50'}`}>
          <h2 className={`text-xl font-bold mb-2 ${isDark ? 'text-red-400' : 'text-red-600'}`}>{tr(settings.language, 'Access denied', 'Zugriff verweigert')}</h2>
          <p className={isDark ? 'text-white/70' : 'text-gray-600'}>{tr(settings.language, 'You lack the necessary administrator permissions to view this page.', 'Dir fehlen die nötigen Administrator-Rechte, um diese Seite zu sehen.')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 md:p-8 overflow-y-auto w-full h-full pb-24 lg:pb-8">
      <div className="max-w-7xl mx-auto">
        {alerts.length > 0 && (
          <div className="mb-8 p-6 rounded-2xl bg-red-500/10 border border-red-500/20">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3 text-red-500 font-bold text-lg">
                <AlertTriangle className="w-6 h-6" />
                <h2>{tr(settings.language, 'System warnings', 'System Warnungen')} ({alerts.length})</h2>
              </div>
              <button 
                onClick={clearAlerts}
                className="text-sm bg-red-500/20 text-red-600 dark:text-red-400 font-bold px-3 py-1.5 rounded-lg hover:bg-red-500/30 transition-colors"
              >
                {tr(settings.language, 'Clear all', 'Alle Leeren')}
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
              {alerts.map(alert => (
                <div key={alert.id} className={`p-3 rounded-lg text-sm border flex flex-col gap-1 ${isDark ? 'bg-black/20 border-white/5' : 'bg-white border-red-100'}`}>
                  <div className="flex justify-between items-start gap-4">
                    <span className="font-bold text-red-600 dark:text-red-400">{alert.type.toUpperCase()}</span>
                    <span className={`text-xs ${isDark ? 'text-white/40' : 'text-gray-400'}`}>
                      {new Date(alert.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className={isDark ? 'text-white/80' : 'text-gray-700'}>{alert.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {typeFilter === 'news' ? (
          /* Announcement Editor Section */
          <div className={`mb-12 p-8 rounded-3xl border ${isDark ? 'bg-neutral-900/50 border-white/10' : 'bg-white border-gray-100 shadow-sm'}`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
                <Megaphone className="w-5 h-5 text-orange-500" />
              </div>
              <div>
                <h2 className="text-xl font-bold">{tr(settings.language, 'News & Bulletin Board', 'Neuigkeiten & Informationstafel')}</h2>
                <p className="text-xs opacity-50 font-bold uppercase tracking-widest">{tr(settings.language, 'Automatically translated into all languages', 'Wird automatisch in alle Sprachen übersetzt')}</p>
              </div>
            </div>
            
            <div className="flex justify-center gap-2 mb-6">
              {(['de', 'en', 'fr', 'es'] as const).map(lang => (
                <button 
                  key={lang}
                  onClick={() => handleLangChange(lang)}
                  className={`px-4 py-2 rounded-lg font-bold transition-all border ${
                    activeLang === lang 
                      ? 'bg-orange-500 border-orange-500 text-white shadow-lg shadow-orange-500/20' 
                      : `border-transparent ${isDark ? 'bg-neutral-800 text-white/50 hover:bg-neutral-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`
                  }`}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Editor & Actions */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                <div className={`w-full rounded-[2.5rem] flex flex-col shadow-2xl border ${
                  isDark 
                    ? 'bg-neutral-900 border-white/10 text-white' 
                    : 'bg-white border-gray-100 text-gray-900 shadow-xl shadow-gray-200/50'
                } overflow-hidden transition-all duration-300`}>
                  {/* Mock Modal Header */}
                  <div className="flex justify-between items-center p-8 pb-4 border-b border-gray-100 dark:border-white/5 select-none pointer-events-none">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center">
                        <Megaphone className="w-6 h-6 text-orange-500" />
                      </div>
                      <div>
                        <h2 className="text-2xl font-black uppercase tracking-tight">{tr(settings.language, 'News & Updates', 'Neuigkeiten & Updates')}</h2>
                        <p className="text-xs opacity-50 font-bold uppercase tracking-widest">{tr(settings.language, "What's new at RSSer?", "Was gibt's neues bei RSSer?")}</p>
                      </div>
                    </div>
                    <div className="p-3 bg-black/5 dark:bg-white/5 rounded-full opacity-30">
                      <X className="w-6 h-6" />
                    </div>
                  </div>

                  {/* Rich Text Editor Menu Bar */}
                  <div className={`px-6 py-2 border-b ${isDark ? 'border-white/5 bg-neutral-950/20' : 'border-gray-100 bg-gray-50/50'}`}>
                    <AdminMenuBar editor={editor} />
                  </div>

                  {/* Simulated Date Badge */}
                  <div className="px-8 pt-6 select-none pointer-events-none flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-orange-500">
                    <Calendar className="w-3 h-3" />
                    <span>
                      {new Date().toLocaleDateString(activeLang === 'de' ? 'de-DE' : activeLang === 'fr' ? 'fr-FR' : activeLang === 'es' ? 'es-ES' : 'en-US', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric'
                      })}
                    </span>
                  </div>

                  {/* Editor Area */}
                  <div className="flex-1 min-h-[300px]">
                    <EditorContent editor={editor} />
                  </div>
                </div>

                {/* Editor Actions Row */}
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <button
                      onClick={handleTestAI}
                      disabled={isTestingAI}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                        isDark ? 'bg-white/5 hover:bg-white/10' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                      } disabled:opacity-50`}
                    >
                      {isTestingAI ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                      {tr(settings.language, 'Test Gemini API', 'Gemini API testen')}
                    </button>
                    {testResult && (
                      <div className={`mt-2 p-3 rounded-xl text-xs max-w-md ${
                        testResult.success 
                          ? (isDark ? 'bg-green-500/10 text-green-400' : 'bg-green-50 text-green-700') 
                          : (isDark ? 'bg-red-500/10 text-red-400' : 'bg-red-50 text-red-700')
                      }`}>
                        <p className="font-bold">{testResult.message}</p>
                        {!testResult.success && (testResult.message.includes("403") || testResult.message.includes("verweigert") || testResult.message.includes("denied")) && (
                          <div className="mt-2 pt-2 border-t border-red-500/20">
                            <p className="mb-2"><strong>{tr(settings.language, 'Important:', 'Wichtig:')}</strong> {tr(settings.language, 'A 403 error often means that API restrictions in Google Cloud Console are blocking access.', 'Ein 403-Fehler bedeutet oft, dass die API-Einschränkungen in der Google Cloud Console den Zugriff verhindern.')}</p>
                            <ul className="list-disc ml-4 space-y-1 mb-2">
                              <li>{tr(settings.language, 'Check whether the Generative Language API is enabled.', 'Prüfe, ob die Generative Language API aktiviert ist.')}</li>
                              <li>{tr(settings.language, 'If the key is restricted, the Generative Language API (not only "Gemini API") must be allowed.', 'Falls der Key eingeschränkt ist, muss die Generative Language API (nicht nur "Gemini API") erlaubt sein.')}</li>
                            </ul>
                            <a 
                              href="https://aistudio.google.com/app/apikey" 
                              target="_blank" 
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-500 hover:underline font-bold"
                            >
                              <RefreshCw className="w-3 h-3" /> {tr(settings.language, 'Create new AI Studio key', 'Neuen AI Studio Key erstellen')}
                            </a>
                            <p className="mt-1 opacity-70">{tr(settings.language, 'AI Studio keys have no restrictions by default.', 'AI Studio Keys haben standardmäßig keine Einschränkungen.')}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <button
                    onClick={handlePublishAnnouncement}
                    disabled={isPublishingAnnouncement}
                    className={`flex items-center justify-center gap-2 px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold transition-all active:scale-[0.98] disabled:opacity-50 shrink-0`}
                  >
                    {isPublishingAnnouncement ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        {tr(settings.language, 'PUBLISH ANNOUNCEMENT', 'ANKÜNDIGUNG VERÖFFENTLICHEN')}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right Column: Announcement History */}
              <div className="lg:col-span-5 h-full">
                <div className={`p-6 rounded-[2rem] border ${
                  isDark ? 'bg-neutral-900 border-white/10' : 'bg-white border-gray-100 shadow-xl shadow-gray-200/50'
                } flex flex-col h-full`}>
                  <h3 className="text-sm font-black uppercase tracking-widest mb-6 opacity-50 px-2 flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-orange-500" />
                    {tr(settings.language, 'Previous announcements', 'Bisherige Ankündigungen')}
                  </h3>
                  
                  {announcements.length > 0 ? (
                    <div className="space-y-4 max-h-[580px] overflow-y-auto pr-2 scrollbar-thin">
                      {announcements.map((ann) => (
                        <div key={ann.id} className={`p-4 rounded-xl border flex justify-between items-start gap-4 transition-all hover:scale-[1.01] ${
                          isDark ? 'bg-white/5 border-white/5 hover:border-white/10' : 'bg-gray-50 border-gray-100 hover:border-gray-200 shadow-sm'
                        }`}>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-orange-500 mb-1">
                              {new Date(ann.createdAt?.seconds * 1000).toLocaleDateString(settings.language === 'en' ? 'en-US' : settings.language === 'fr' ? 'fr-FR' : settings.language === 'es' ? 'es-ES' : 'de-DE')}
                            </div>
                            <div 
                              className="text-sm line-clamp-3 opacity-70 prose prose-sm max-w-none dark:prose-invert font-medium leading-relaxed"
                              dangerouslySetInnerHTML={{ __html: ann.content[settings.language as 'de' | 'en' | 'fr' | 'es'] || ann.content.de }}
                            />
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <button 
                              onClick={() => handleRetranslate(ann)}
                              className="p-2 hover:bg-orange-500/10 hover:text-orange-500 rounded-lg transition-colors"
                              title={tr(settings.language, 'Retranslate', 'Neu übersetzen')}
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDeleteAnnouncement(ann.id)}
                              className="p-2 hover:bg-red-500/10 hover:text-red-500 rounded-lg transition-colors"
                              title={tr(settings.language, 'Delete', 'Löschen')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-12 text-center opacity-40">
                      <Megaphone className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p className="text-sm font-bold">{tr(settings.language, 'No announcements published yet.', 'Noch keine Ankündigungen veröffentlicht.')}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : typeFilter === 'messages' ? (
          /* Messages & Support Inquiries Section */
          <div className="space-y-6">
            <div className={`p-6 sm:p-8 rounded-3xl border ${isDark ? 'bg-neutral-900/50 border-white/10' : 'bg-white border-gray-100 shadow-sm'}`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-gray-100 dark:border-white/5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center">
                    <Mail className="w-6 h-6 text-emerald-500" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight">{tr(settings.language, 'Support Requests & User Wishes', 'Support-Anfragen & Nutzerwünsche')}</h1>
                    <p className="text-xs sm:text-sm opacity-60">
                      {tr(settings.language, 'Messages from the forms (sent directly to {email} and saved here)', 'Nachrichten aus den Formularen (gehen direkt an {email} und werden hier gespeichert)').split('{email}')[0]}
                      <span className="font-semibold text-emerald-500">hj.wuethrich@gmail.com</span>
                      {tr(settings.language, 'Messages from the forms (sent directly to {email} and saved here)', 'Nachrichten aus den Formularen (gehen direkt an {email} und werden hier gespeichert)').split('{email}')[1] || ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={fetchMessages}
                    disabled={loadingMessages}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                      isDark ? 'bg-white/5 hover:bg-white/10 border-white/10 text-white' : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-800'
                    }`}
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingMessages ? 'animate-spin' : ''}`} />
                    <span>{tr(settings.language, 'Refresh', 'Aktualisieren')}</span>
                  </button>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-2 mb-6">
                <button
                  onClick={() => setMessageFilter('all')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    messageFilter === 'all'
                      ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                      : isDark ? 'bg-white/5 text-white/70 hover:bg-white/10' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {tr(settings.language, 'All', 'Alle')} ({messages.length})
                </button>
                <button
                  onClick={() => setMessageFilter('support')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    messageFilter === 'support'
                      ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                      : isDark ? 'bg-white/5 text-white/70 hover:bg-white/10' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Support ({messages.filter(m => m.type === 'support').length})
                </button>
                <button
                  onClick={() => setMessageFilter('wishes')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    messageFilter === 'wishes'
                      ? 'bg-purple-500 text-white shadow-md shadow-purple-500/20'
                      : isDark ? 'bg-white/5 text-white/70 hover:bg-white/10' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {tr(settings.language, 'Wishes', 'Wünsche')} ({messages.filter(m => m.type === 'wishes').length})
                </button>
                <button
                  onClick={() => setMessageFilter('newsletter')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    messageFilter === 'newsletter'
                      ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20'
                      : isDark ? 'bg-white/5 text-white/70 hover:bg-white/10' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Newsletter ({messages.filter(m => m.type === 'newsletter').length})
                </button>
              </div>

              {/* Message List */}
              {loadingMessages ? (
                <div className="py-20 flex flex-col items-center justify-center text-center opacity-60">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mb-3" />
                  <p className="text-sm font-medium">{tr(settings.language, 'Loading messages...', 'Nachrichten werden geladen...')}</p>
                </div>
              ) : messages.filter(m => messageFilter === 'all' || m.type === messageFilter).length === 0 ? (
                <div className="py-20 text-center opacity-40">
                  <Mail className="w-14 h-14 mx-auto mb-4 opacity-50" />
                  <p className="text-base font-bold">{tr(settings.language, 'No messages available', 'Keine Nachrichten vorhanden')}</p>
                  <p className="text-xs mt-1">{tr(settings.language, 'Submitted support tickets or wishes will appear here automatically.', 'Eingereichte Support-Tickets oder Wünsche erscheinen automatisch hier.')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages
                    .filter(m => messageFilter === 'all' || m.type === messageFilter)
                    .map(msg => {
                      const isSupport = msg.type === 'support';
                      const isNewsletter = msg.type === 'newsletter';
                      const status = msg.status || 'new';

                      return (
                        <div
                          key={msg.id}
                          className={`p-6 rounded-2xl border transition-all ${
                            isDark
                              ? status === 'new'
                                ? 'bg-emerald-950/10 border-emerald-500/30'
                                : 'bg-black/20 border-white/5'
                              : status === 'new'
                                ? 'bg-emerald-50/50 border-emerald-200'
                                : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                            <div className="flex flex-wrap items-center gap-2">
                              {/* Type Badge */}
                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider ${
                                  isSupport
                                    ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20'
                                    : isNewsletter
                                    ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                                    : 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                                }`}
                              >
                                {isSupport ? 'Support' : isNewsletter ? 'Newsletter' : tr(settings.language, 'Wish', 'Wunsch')}
                              </span>

                              {/* Status Badge */}
                              <button
                                onClick={() => handleToggleMessageStatus(msg.id, status)}
                                title={tr(settings.language, 'Click to change status', 'Klicken zum Ändern des Status')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-transform active:scale-95 flex items-center gap-1 ${
                                  status === 'new'
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                                    : status === 'read'
                                    ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                                    : 'bg-gray-500/15 text-gray-600 dark:text-gray-400 border border-gray-500/30'
                                }`}
                              >
                                {status === 'new' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                                <span>{status === 'new' ? tr(settings.language, 'New', 'Neu') : status === 'read' ? tr(settings.language, 'Read', 'Gelesen') : tr(settings.language, 'Resolved', 'Erledigt')}</span>
                              </button>

                              {/* Timestamp */}
                              <span className="text-xs opacity-50 ml-1">
                                {msg.formattedDate}
                              </span>
                            </div>

                            {/* Actions Header */}
                            <div className="flex items-center gap-2">
                              <a
                                href={`mailto:${msg.userEmail}?subject=Re: RSSer ${isSupport ? 'Support' : isNewsletter ? 'Newsletter' : tr(settings.language, 'Feature Request', 'Funktionswunsch')}&body=${encodeURIComponent(tr(settings.language, 'Hello,\n\nThank you for your interest in RSSer!\n\n', 'Hallo,\n\nVielen Dank für dein Interesse an RSSer!\n\n'))}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                              >
                                <Reply className="w-3.5 h-3.5" />
                                <span>{tr(settings.language, 'Reply', 'Antworten')}</span>
                              </a>
                              <button
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="p-1.5 hover:bg-rose-500/10 hover:text-rose-500 rounded-lg transition-colors opacity-70 hover:opacity-100"
                                title={tr(settings.language, 'Delete message', 'Nachricht löschen')}
                              >
                                <Trash2 className="w-4 h-4 text-rose-500" />
                              </button>
                            </div>
                          </div>

                          {/* Sender details */}
                          <div className="mb-3 flex items-center gap-2">
                            <span className="text-xs opacity-50 font-bold uppercase tracking-wider">{tr(settings.language, 'Sender:', 'Absender:')}</span>
                            <a
                              href={`mailto:${msg.userEmail}`}
                              className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                            >
                              {msg.userEmail}
                            </a>
                          </div>

                          {/* Message Body */}
                          <div
                            className={`p-4 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                              isDark ? 'bg-black/30 border border-white/5 text-gray-200' : 'bg-white border border-gray-200/60 text-gray-800'
                            }`}
                          >
                            {msg.message}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <h1 className="text-2xl font-bold">{tr(settings.language, 'Global Database Management', 'Globale Datenbank Verwaltung')}</h1>
              <div className="flex flex-wrap gap-2.5">
                <button 
                  onClick={handleImportMikeStreetyCatalog}
                  disabled={isImportingCatalog || isCleaning || isSyncing}
                  className="flex items-center gap-2 px-3.5 py-2 bg-purple-600/10 hover:bg-purple-600/20 text-purple-600 dark:text-purple-400 border border-purple-500/20 rounded-xl text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  title={tr(settings.language, 'Imports all 6,631 feeds & podcasts from subscribeto.mikestreety.co.uk into Firestore', 'Importiert alle 6.631 Feeds & Podcasts aus subscribeto.mikestreety.co.uk in Firestore')}
                >
                  {isImportingCatalog ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {isImportingCatalog 
                    ? tr(settings.language, 'Importing ({percent}% - {current}/{total})...', 'Importiere ({percent}% - {current}/{total})...')
                        .replace('{percent}', String(catalogImportProgress?.percent ?? 0))
                        .replace('{current}', String(catalogImportProgress?.current ?? 0))
                        .replace('{total}', String(catalogImportProgress?.total ?? 6631))
                    : tr(settings.language, 'Import Mike Streety (6,631) to DB', 'Mike Streety (6.631) in DB importieren')}
                </button>
                <button 
                  onClick={handleSyncDefaultSources}
                  disabled={isSyncing || isImportingCatalog || isCleaning}
                  className="flex items-center gap-2 px-3.5 py-2 bg-blue-600/10 hover:bg-blue-600/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 rounded-xl text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  title={tr(settings.language, 'Synchronizes curated default sources', 'Synchronisiert die kuratierten Standard-Quellen')}
                >
                  {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  {tr(settings.language, 'Default Sources Sync', 'Standard-Quellen Sync')}
                </button>
                <button 
                  onClick={handleCleanupSources}
                  disabled={isCleaning || isImportingCatalog || isSyncing}
                  className="flex items-center gap-2 px-3.5 py-2 bg-rose-600/10 hover:bg-rose-600/20 text-rose-500 border border-rose-500/20 rounded-xl text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isCleaning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  {tr(settings.language, 'Clean up DB', 'DB Aufräumen')}
                </button>
                <button 
                  onClick={() => { setIsAddingSource(true); setEditingSource({ type: typeFilter }); }}
                  className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shadow-xs"
                >
                  {tr(settings.language, 'Add new source', 'Neue Quelle hinzufügen')}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-6 mb-6 mt-2">
              <div className="flex flex-col md:flex-row gap-4 w-full">
                <div className="relative flex-1">
                  <Search className={`absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 ${isDark ? 'text-white/40' : 'text-gray-400'}`} />
                  <input 
                    type="text"
                    placeholder={tr(settings.language, 'Search by title, URL...', 'Suchen nach Titel, URL...')}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className={`w-full pl-12 pr-4 py-3 rounded-xl border ${isDark ? 'bg-neutral-900 border-white/10 focus:border-orange-500' : 'bg-white border-gray-200 focus:border-orange-500'} transition-colors outline-none`}
                  />
                </div>
                
                <div className="flex gap-4">
                  <div className="relative">
                    <select
                      value={categoryFilter}
                      onChange={e => setCategoryFilter(e.target.value)}
                      className={`pl-4 pr-10 py-3 rounded-xl border appearance-none ${isDark ? 'bg-neutral-900 border-white/10 text-white' : 'bg-white border-gray-200 text-gray-900'} focus:border-orange-500 outline-none transition-colors min-w-[160px]`}
                    >
                      <option value="">{tr(settings.language, 'All categories', 'Alle Kategorien')}</option>
                      {(typeFilter === 'radio' ? ['Pop', '60s', '70s', '80s', '90s', 'Game Music', 'Black', 'Rock', 'Heavy Metal', 'Relax', 'KPop', 'Nachrichten', 'Klassik', 'Dance / Electronic', 'Hip Hop', 'Jazz', 'Country', 'Volksmusik', 'Rap', 'Schlager', 'Techno'] : FEED_CATEGORIES).map(cat => (
                        <option key={cat} value={cat}>{t('cat-' + cat, cat)}</option>
                      ))}
                    </select>
                    <Filter className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none opacity-50`} />
                  </div>

                  <div className="relative">
                    <select
                      value={languageFilter}
                      onChange={e => setLanguageFilter(e.target.value)}
                      className={`pl-4 pr-10 py-3 rounded-xl border appearance-none ${isDark ? 'bg-neutral-900 border-white/10 text-white' : 'bg-white border-gray-200 text-gray-900'} focus:border-orange-500 outline-none transition-colors min-w-[120px]`}
                    >
                      <option value="">{tr(settings.language, 'All languages', 'Alle Sprachen')}</option>
                      <option value="de">Deutsch</option>
                      <option value="en">English</option>
                      <option value="fr">Français</option>
                      <option value="es">Español</option>
                    </select>
                    <Globe className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none opacity-50`} />
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-4 font-medium text-sm text-gray-500">
              {tr(settings.language, '{count} entries found', '{count} Einträge gefunden').replace('{count}', String(filteredSources.length))}
            </div>

            <div className={`grid gap-4 ${
              typeFilter === 'podcasts' || typeFilter === 'radio'
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
            }`}>
              {filteredSources.map((source, idx) => {
                const domain = source.url ? (new URL(source.url).hostname.replace('www.', '')) : '';
                let ytThumbnail = null;
                if (source.url) {
                  const match = source.url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
                  if (match && match[1]) ytThumbnail = `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg`;
                }
                const fallbackImage = source.imageUrl || ytThumbnail || (domain && source.type !== 'youtube' ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128` : null);
                const displayImage = fallbackImage;
                
                if (source.type === 'podcasts' || source.type === 'radio') {
                  return (
                    <div key={`admin-src-${source.id || source.url}-${idx}`} className={`group flex flex-col overflow-hidden rounded-2xl border transition-all hover:-translate-y-1 relative ${
                      isDark ? 'border-white/10 bg-neutral-900/55 hover:bg-neutral-800/85 hover:border-white/25 dark:backdrop-blur-sm' : 'border-gray-200 bg-white/70 hover:bg-white/85 shadow-sm backdrop-blur-sm'
                    }`}>
                      <div className="absolute top-2 right-2 flex gap-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => setEditingSource(source)} className={`p-1.5 rounded-full ${isDark ? 'bg-black/40 hover:bg-black/60 text-white/70 hover:text-white' : 'bg-white/80 hover:bg-white text-gray-500 hover:text-black'} backdrop-blur-sm transition-all`} title={tr(settings.language, 'Edit', 'Bearbeiten')}>
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(source.id)} className={`p-1.5 rounded-full ${isDark ? 'bg-black/40 hover:bg-black/60 text-white/70 hover:text-red-400' : 'bg-white/80 hover:bg-white text-gray-500 hover:text-red-500'} backdrop-blur-sm transition-all`} title={tr(settings.language, 'Delete', 'Löschen')}>
                          ✕
                        </button>
                      </div>
                      <div className="absolute top-2 left-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => setPlayingAudio({ title: source.title || 'Preview', url: source.url, feedTitle: source.title || 'Preview', imageUrl: displayImage })} className={`p-1.5 rounded-full ${isDark ? 'bg-black/40 hover:bg-black/60 text-white/70 hover:text-orange-400' : 'bg-white/80 hover:bg-white text-gray-500 hover:text-orange-500'} backdrop-blur-sm transition-all`} title={tr(settings.language, 'Play preview', 'Vorschau abspielen')}>
                          <Play className="w-4 h-4 ml-0.5" />
                        </button>
                      </div>
                      
                      <div className="relative aspect-square w-full bg-gray-100 dark:bg-neutral-800 flex items-center justify-center overflow-hidden">
                        {displayImage ? (
                          <img 
                            src={displayImage} 
                            alt="" 
                            className="w-full h-full object-cover" 
                            referrerPolicy="no-referrer" 
                            onError={(e) => { 
                              const currentSrc = e.currentTarget.src;
                              if (currentSrc.includes('hqdefault.jpg')) {
                                e.currentTarget.src = currentSrc.replace('hqdefault.jpg', 'mqdefault.jpg');
                              } else if (currentSrc.includes('mqdefault.jpg')) {
                                e.currentTarget.src = currentSrc.replace('mqdefault.jpg', 'default.jpg');
                              } else {
                                e.currentTarget.style.display = 'none';
                                const sibling = e.currentTarget.nextElementSibling as HTMLElement;
                                if (sibling) sibling.style.display = 'flex';
                              }
                            }} 
                          />
                        ) : null}
                        <div className="w-full h-full flex items-center justify-center font-bold text-2xl uppercase bg-orange-500/10 dark:bg-orange-500/5 text-orange-500" style={{ display: displayImage ? 'none' : 'flex' }}>
                           {source.title?.charAt(0)?.toUpperCase()}
                        </div>
                        <div className="absolute inset-0 bg-black/40 opacity-0 transition-opacity" />
                      </div>
                      <div className="p-4 flex flex-col flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`text-[10px] font-bold uppercase tracking-wider ${source.type === 'radio' ? 'text-blue-500 dark:text-blue-400' : 'text-purple-600 dark:text-purple-400'}`}>{source.category}</span>
                        </div>
                        <h3 className="font-bold text-[15px] leading-tight mb-1 line-clamp-2">{source.title || tr(settings.language, 'Untitled', 'Ohne Titel')}</h3>
                        <p className={`text-[11px] opacity-60 line-clamp-1 mt-auto`}>{domain || source.url}</p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={`admin-list-${source.id || source.url}-${idx}`} className={`flex items-center gap-4 p-4 rounded-xl border ${isDark ? 'border-white/10 bg-neutral-900/55 hover:bg-neutral-800/85 hover:border-white/25 dark:backdrop-blur-sm' : 'border-gray-200 bg-white/70 hover:bg-white/85 shadow-sm backdrop-blur-sm'}`}>
                    {source.imageUrl || ytThumbnail || fallbackImage ? (
                      <img 
                        src={source.imageUrl || ytThumbnail || fallbackImage || undefined} 
                        alt="" 
                        className="w-12 h-12 rounded-lg bg-black/5 object-cover shrink-0" 
                        onError={(e) => { 
                          const currentSrc = e.currentTarget.src;
                          if (currentSrc.includes('hqdefault.jpg')) {
                            e.currentTarget.src = currentSrc.replace('hqdefault.jpg', 'mqdefault.jpg');
                          } else if (currentSrc.includes('mqdefault.jpg')) {
                            e.currentTarget.src = currentSrc.replace('mqdefault.jpg', 'default.jpg');
                          } else {
                            e.currentTarget.style.display = 'none';
                            const sibling = e.currentTarget.nextElementSibling as HTMLElement;
                            if (sibling) sibling.style.display = 'flex';
                          }
                        }} 
                        referrerPolicy="no-referrer" 
                      />
                    ) : null}
                    {(!source.imageUrl && !ytThumbnail && !fallbackImage) ? (
                      <div className="w-12 h-12 rounded-lg bg-black/5 dark:bg-white/5 flex items-center justify-center shrink-0">
                        {source.type === 'youtube' ? <Youtube className="w-6 h-6 text-red-500" /> : source.type === 'podcasts' ? <Podcast className="w-6 h-6 text-purple-500" /> : source.type === 'radio' ? <Radio className="w-6 h-6 text-blue-500" /> : <Rss className="w-6 h-6 text-orange-500" />}
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-black/5 dark:bg-white/5 flex items-center justify-center font-bold text-lg uppercase shrink-0 text-orange-500" style={{ display: 'none' }}>
                        {source.title?.charAt(0)?.toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-white/50' : 'text-gray-500'}`}>{source.category ? t('cat-' + source.category, source.category) : source.type}</span>
                      </div>
                      <h3 className="font-bold text-sm truncate">{source.title || tr(settings.language, 'Untitled', 'Ohne Titel')}</h3>
                      <p className={`text-xs truncate ${isDark ? 'text-white/40' : 'text-gray-400'}`}>{domain || source.url}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setEditingSource(source)} className={`p-2 rounded-lg text-gray-500 hover:bg-black/5 dark:hover:bg-white/5 transition-colors bg-black/5 dark:bg-white/5 shrink-0`} style={{ width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title={tr(settings.language, 'Edit', 'Bearbeiten')}>
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(source.id)} className={`p-2 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors bg-black/5 dark:bg-white/5 shrink-0`} style={{ width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title={tr(settings.language, 'Delete', 'Löschen')}>
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {editingSource && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto" onClick={() => { setEditingSource(null); setEditFile(null); setIsAddingSource(false); }}>
          <div 
            onClick={e => e.stopPropagation()} 
            className={`relative w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl ${isDark ? 'bg-neutral-900 border border-white/10 text-white' : 'bg-white text-gray-900'} my-auto`}
          >
            {editingSource.type === 'radio' ? (
              <>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold">
                    {isAddingSource 
                      ? tr(settings.language, 'Add Radio Station', 'Radiosender hinzufügen') 
                      : tr(settings.language, 'Edit Radio Station', 'Radiosender bearbeiten')
                    }
                  </h2>
                  <button onClick={() => { setEditingSource(null); setEditFile(null); setIsAddingSource(false); }} className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <form onSubmit={isAddingSource ? handleAddSource : handleSave} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">{tr(settings.language, 'Title', 'Titel')}</label>
                    <input 
                      type="text" 
                      value={editingSource.title || ''} 
                      onChange={e => setEditingSource({...editingSource, title: e.target.value})}
                      className={`w-full p-3 rounded-xl border ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-colors outline-none`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">URL</label>
                    <div className="flex gap-2">
                      <input 
                        type="url" 
                        value={editingSource.url || ''} 
                        onChange={e => setEditingSource({...editingSource, url: e.target.value})}
                        className={`w-full p-3 rounded-xl border flex-1 ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-colors outline-none`}
                        required
                      />
                      {editingSource.url && (
                        <button
                          type="button"
                          onClick={() => setPlayingAudio({ title: editingSource.title || 'Preview', url: editingSource.url, feedTitle: editingSource.title || 'Preview', imageUrl: editingSource.imageUrl || null })}
                          className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all active:scale-95 ${isDark ? 'bg-orange-500/10 text-orange-500 hover:bg-orange-500/20' : 'bg-orange-100 text-orange-600 hover:bg-orange-200'}`}
                        >
                          <Play className="w-5 h-5 fill-current" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Genre
                    </label>
                    <select
                      value={editingSource.category || ''}
                      onChange={e => setEditingSource({...editingSource, category: e.target.value})}
                      className={`w-full p-3 rounded-xl border appearance-none ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-colors outline-none`}
                    >
                      <option value="">{tr(settings.language, 'Please select...', 'Auswählen...')}</option>
                      <option value="Pop">Pop</option>
                      <option value="60s">60s</option>
                      <option value="70s">70s</option>
                      <option value="80s">80s</option>
                      <option value="90s">90s</option>
                      <option value="Game Music">Game Music</option>
                      <option value="Black">Black</option>
                      <option value="Rock">Rock</option>
                      <option value="Heavy Metal">Heavy Metal</option>
                      <option value="Relax">Relax</option>
                      <option value="KPop">KPop</option>
                      <option value="Nachrichten">{t('cat-Nachrichten', 'Nachrichten')}</option>
                      <option value="Klassik">{t('cat-Klassik', 'Klassik')}</option>
                      <option value="Dance / Electronic">Dance / Electronic</option>
                      <option value="Hip Hop">Hip Hop</option>
                      <option value="Jazz">Jazz</option>
                      <option value="Country">Country</option>
                      <option value="Volksmusik">{t('cat-Volksmusik', 'Volksmusik')}</option>
                      <option value="Rap">Rap</option>
                      <option value="Schlager">{t('cat-Schlager', 'Schlager')}</option>
                      <option value="Techno">Techno</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      {tr(settings.language, 'Language', 'Sprache')}
                    </label>
                    <select
                      value={editingSource.language || 'de'}
                      onChange={e => setEditingSource({...editingSource, language: e.target.value})}
                      className={`w-full p-3 rounded-xl border appearance-none ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-colors outline-none`}
                    >
                      <option value="de">🇩🇪 Deutsch</option>
                      <option value="en">🇬🇧 English</option>
                      <option value="fr">🇫🇷 Français</option>
                      <option value="es">🇪🇸 Español</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">{tr(settings.language, 'Icon / Logo', 'Icon / Logo')}</label>
                    <div className="flex items-center gap-4">
                      {(editFile || editingSource.imageUrl) && (
                        <img src={editFile ? URL.createObjectURL(editFile) : editingSource.imageUrl} 
                          alt="" 
                          className="w-12 h-12 rounded-lg object-cover bg-black/5 dark:bg-white/5 border border-white/10 shadow-md" referrerPolicy="no-referrer" />
                      )}
                      <input 
                        type="file" 
                        accept="image/*"
                        id="edit-upload"
                        className="hidden"
                        onChange={e => e.target.files && setEditFile(e.target.files[0])}
                      />
                      <label 
                        htmlFor="edit-upload"
                        className={`px-4 py-2 cursor-pointer flex items-center gap-2 rounded-lg font-medium transition-colors ${isDark ? 'bg-white/10 hover:bg-white/20' : 'bg-gray-100 hover:bg-gray-200'}`}
                      >
                        <Upload className="w-4 h-4" />
                        {tr(settings.language, 'Upload new image', 'Neues Bild hochladen')}
                      </label>
                    </div>
                  </div>

                  <div className="pt-4">
                    <button 
                      type="submit" 
                      disabled={editUploading}
                      className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {editUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : tr(settings.language, 'Save', 'Speichern')}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-3xl font-black uppercase tracking-tight">{isAddingSource ? tr(settings.language, 'New entry', 'Neuer Eintrag') : tr(settings.language, 'Edit', 'Bearbeiten')}</h2>
                  <button 
                    onClick={() => { setEditingSource(null); setEditFile(null); setIsAddingSource(false); }} 
                    className="p-2.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-colors"
                    aria-label={tr(settings.language, 'Close', 'Schließen')}
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <form onSubmit={isAddingSource ? handleAddSource : handleSave} className="space-y-6">
                  {editingSource.type !== 'radio' && (
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 mb-2 ml-1">{tr(settings.language, 'Type', 'Typ')}</label>
                      <div className="relative">
                        <select 
                          value={editingSource.type || 'feeds'} 
                          onChange={e => setEditingSource({...editingSource, type: e.target.value})}
                          className={`w-full p-4 rounded-2xl border appearance-none font-bold ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-all outline-none`}
                        >
                          <option value="feeds">RSS Feeds</option>
                          <option value="youtube">YouTube</option>
                          <option value="podcasts">Podcasts</option>
                        </select>
                        <Settings className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 pointer-events-none" />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 mb-2 ml-1">{tr(settings.language, 'Title', 'Titel')}</label>
                    <input 
                      type="text" 
                      value={editingSource.title || ''} 
                      onChange={e => setEditingSource({...editingSource, title: e.target.value})}
                      className={`w-full p-4 rounded-2xl border font-bold ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-all outline-none`}
                      placeholder={tr(settings.language, 'Source title...', 'Quellen Titel...')}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 mb-2 ml-1">URL</label>
                    <div className="flex gap-2">
                      <input 
                        type="url" 
                        value={editingSource.url || ''} 
                        onChange={e => setEditingSource({...editingSource, url: e.target.value})}
                        className={`w-full p-4 rounded-2xl border font-bold flex-1 ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-all outline-none`}
                        placeholder="https://..."
                        required
                      />
                      {(editingSource.type === 'radio' || editingSource.type === 'podcasts') && editingSource.url && (
                        <button
                          type="button"
                          onClick={() => setPlayingAudio({ title: editingSource.title || 'Preview', url: editingSource.url, feedTitle: editingSource.title || 'Preview', imageUrl: editingSource.imageUrl || null })}
                          className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all active:scale-95 ${isDark ? 'bg-orange-500/10 text-orange-500 hover:bg-orange-500/20' : 'bg-orange-100 text-orange-600 hover:bg-orange-200'}`}
                        >
                          <Play className="w-6 h-6 fill-current" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 mb-2 ml-1">{tr(settings.language, 'Language', 'Sprache')}</label>
                      <div className="relative">
                        <select 
                          value={editingSource.language || 'de'} 
                          onChange={e => setEditingSource({...editingSource, language: e.target.value})}
                          className={`w-full p-4 rounded-2xl border appearance-none font-bold ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-all outline-none`}
                        >
                          <option value="de">Deutsch</option>
                          <option value="en">English</option>
                          <option value="fr">Français</option>
                          <option value="es">Español</option>
                        </select>
                        <Globe className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 mb-2 ml-1">
                        {editingSource.type === 'radio' ? 'Genre' : tr(settings.language, 'Category', 'Kategorie')}
                      </label>
                      <div className="relative">
                        {editingSource.type === 'radio' ? (
                          <select
                            value={editingSource.category || ''}
                            onChange={e => setEditingSource({...editingSource, category: e.target.value})}
                            className={`w-full p-4 rounded-2xl border appearance-none font-bold ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-all outline-none`}
                          >
                            <option value="">{tr(settings.language, 'Please select...', 'Auswählen...')}</option>
                            {['Pop', '60s', '70s', '80s', '90s', 'Game Music', 'Black', 'Rock', 'Heavy Metal', 'Relax', 'KPop', 'Nachrichten', 'Klassik', 'Dance / Electronic', 'Hip Hop', 'Jazz', 'Country', 'Volksmusik', 'Rap', 'Schlager', 'Techno'].map(g => (
                              <option key={g} value={g}>{g === 'Nachrichten' ? t('cat-Nachrichten', 'Nachrichten') : g === 'Klassik' ? t('cat-Klassik', 'Klassik') : g === 'Volksmusik' ? t('cat-Volksmusik', 'Volksmusik') : g === 'Schlager' ? t('cat-Schlager', 'Schlager') : g}</option>
                            ))}
                          </select>
                        ) : (
                          <select 
                            value={editingSource.category || ''} 
                            onChange={e => setEditingSource({...editingSource, category: e.target.value})}
                            className={`w-full p-4 rounded-2xl border appearance-none font-bold ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500' : 'bg-gray-50 border-gray-200 focus:border-orange-500'} transition-all outline-none`}
                          >
                            <option value="" disabled>{tr(settings.language, 'Choose...', 'Wählen...')}</option>
                            {FEED_CATEGORIES.map(cat => (
                              <option key={cat} value={cat}>{t('cat-' + cat, cat)}</option>
                            ))}
                          </select>
                        )}
                        <Filter className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 ml-1">
                        {editingSource.type === 'podcasts' ? tr(settings.language, 'Podcast Cover / Artwork', 'Podcast Cover / Artwork') : tr(settings.language, 'Icon / Cover Image', 'Icon / Cover-Bild')}
                      </label>
                      {(editFile || editingSource.imageUrl) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditFile(null);
                            setEditingSource({ ...editingSource, imageUrl: '' });
                          }}
                          className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1 font-semibold"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {tr(settings.language, 'Remove cover', 'Cover entfernen')}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      {(editFile || editingSource.imageUrl) ? (
                        <img 
                          src={editFile ? URL.createObjectURL(editFile) : editingSource.imageUrl} 
                          alt={tr(settings.language, 'Cover preview', 'Cover Vorschau')} 
                          className="w-16 h-16 rounded-2xl object-cover bg-black/5 dark:bg-white/5 border border-white/10 shadow-lg shrink-0" 
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.target as HTMLElement).style.opacity = '0.3';
                          }}
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl border border-dashed border-gray-300 dark:border-white/10 flex items-center justify-center text-gray-400 bg-black/5 dark:bg-white/5 shrink-0">
                          <ImageIcon className="w-7 h-7 opacity-40" />
                        </div>
                      )}
                      
                      <div className="flex-1 space-y-2">
                        <input 
                          type="url" 
                          value={editingSource.imageUrl || ''} 
                          onChange={e => {
                            setEditFile(null);
                            setEditingSource({ ...editingSource, imageUrl: e.target.value });
                          }}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium ${isDark ? 'bg-neutral-800 border-white/10 focus:border-orange-500 text-white' : 'bg-gray-50 border-gray-200 focus:border-orange-500 text-gray-800'} transition-all outline-none`}
                          placeholder={tr(settings.language, 'https://... Insert image URL', 'https://... Bild-URL einfügen')}
                        />
                        
                        <div className="flex items-center gap-2">
                          <input 
                            type="file" 
                            accept="image/*"
                            id="edit-upload"
                            className="hidden"
                            onChange={e => e.target.files && setEditFile(e.target.files[0])}
                          />
                          <label 
                            htmlFor="edit-upload"
                            className={`cursor-pointer px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-all ${isDark ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            {editFile ? tr(settings.language, 'Choose another image', 'Anderes Bild wählen') : tr(settings.language, 'Upload file', 'Datei hochladen')}
                          </label>
                          <span className="text-[10px] text-gray-400">JPG, PNG, WebP (max 512px)</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4">
                    <button 
                      type="submit" 
                      disabled={editUploading}
                      className="w-full bg-orange-600 hover:bg-orange-700 text-white font-black uppercase tracking-[0.2em] py-5 rounded-2xl transition-all shadow-xl shadow-orange-600/20 active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-3"
                    >
                      {editUploading ? <Loader2 className="w-6 h-6 animate-spin" /> : (
                        <>
                          <CheckCheck className="w-6 h-6" />
                          {tr(settings.language, 'APPLY', 'ÜBERNEHMEN')}
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
