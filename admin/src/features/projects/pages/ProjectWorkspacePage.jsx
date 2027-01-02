import { useCallback, useEffect, useRef, useState } from 'react';
import { useProjects } from '../hooks/useProjects.js';
import { useProject } from '../hooks/useProject.js';
import { useRenameProject } from '../hooks/useRenameProject.js';
import { pickRememberedProject, writeProjectHash } from '../hooks/useRememberedProject.js';
import { projectNameError } from '../model/project.js';
import { DeleteProjectDialog } from '../components/DeleteProjectDialog.jsx';
import { NewProjectDialog } from '../components/NewProjectDialog.jsx';
import { defaultProjectTab } from '../components/ProjectTabs.jsx';
import { ProjectBody } from '../components/ProjectBody.jsx';
import { getUser } from '../../../shared/lib/session.js';

export function ProjectWorkspacePage() {
  const api = useProjects();
  const switcherRef = useRef(null);
  const fileRef = useRef(null);
  const rename = useRenameProject();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [mainTab, setMainTab] = useState(() => defaultProjectTab(getUser()?.role));
  const [section, setSection] = useState('products');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherQuery, setSwitcherQuery] = useState('');
  const [dialog, setDialog] = useState(null);
  const [newName, setNewName] = useState('');
  const [newError, setNewError] = useState('');
  const [deleteText, setDeleteText] = useState('');
  const [actionError, setActionError] = useState('');
  const [loadingProject, setLoadingProject] = useState(false);
  const [exporting, setExporting] = useState(false);

  const project = useProject(projects, currentId);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await api.load();
      const nextId = pickRememberedProject(data.projects, data.currentId);
      setProjects(data.projects);
      setCurrentId(nextId);
      if (nextId) {
        await api.remember(nextId);
        writeProjectHash(nextId);
      }
    } catch (err) {
      setError(err.message || 'Could not load projects');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    function onKey(event) {
      if (event.key !== 'Escape') return;
      if (dialog) {
        setDialog(null);
        return;
      }
      if (rename.renaming) {
        rename.cancelRename();
        return;
      }
      if (switcherOpen) setSwitcherOpen(false);
    }
    function onDocClick(event) {
      if (switcherRef.current?.contains(event.target)) return;
      setSwitcherOpen(false);
    }
    window.addEventListener('keydown', onKey);
    document.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDocClick);
    };
  }, [dialog, rename.renaming, switcherOpen]);

  function openNew() {
    setDialog('new');
    setNewName('');
    setNewError('');
    setSwitcherOpen(false);
  }

  async function submitRename(event) {
    event.preventDefault();
    if (!project) return;
    if (!rename.validateRename(projects, project.id)) return;
    try {
      await api.rename(project.id, rename.renameValue);
      const data = await api.load();
      setProjects(data.projects);
      rename.finishRename();
    } catch (err) {
      rename.setRenameError(err.message);
    }
  }

  async function submitNew() {
    const nameError = projectNameError(newName, projects);
    if (nameError) {
      setNewError(nameError);
      return;
    }
    try {
      const created = await api.create({ name: newName });
      const data = await api.load();
      setProjects(data.projects);
      setCurrentId(created.id);
      setDialog(null);
      setMainTab(defaultProjectTab(getUser()?.role));
      setSection('products');
      writeProjectHash(created.id);
    } catch (err) {
      setNewError(err.message);
    }
  }

  function openLoad() {
    setActionError('');
    setSwitcherOpen(false);
    fileRef.current?.click();
  }

  async function exportCurrent() {
    if (!project) return;
    setActionError('');
    setExporting(true);
    try {
      await api.exportOne(project.id, project.name);
    } catch (err) {
      setActionError(err.message || 'Could not export the project');
    } finally {
      setExporting(false);
    }
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setActionError('');
    setLoadingProject(true);
    try {
      const text = await file.text();
      const created = await api.importOne(text);
      const data = await api.load();
      setProjects(data.projects);
      setCurrentId(created.id);
      setMainTab(defaultProjectTab(getUser()?.role));
      setSection('products');
      writeProjectHash(created.id);
    } catch (err) {
      setActionError(err.message || 'Could not load the project');
    } finally {
      setLoadingProject(false);
    }
  }

  async function submitDelete() {
    if (!project || deleteText !== project.name) return;
    try {
      const result = await api.remove(project.id);
      setProjects(result.projects);
      setCurrentId(result.currentId);
      setDialog(null);
      setDeleteText('');
      writeProjectHash(result.currentId);
    } catch (err) {
      setError(err.message);
    }
  }

  const onProductsCount = useCallback((count) => {
    setProjects((list) => list.map((item) => (
      item.id === currentId ? { ...item, counts: { ...item.counts, products: count } } : item
    )));
  }, [currentId]);

  const onTypesCount = useCallback((count) => {
    setProjects((list) => list.map((item) => (
      item.id === currentId ? { ...item, counts: { ...item.counts, types: count } } : item
    )));
  }, [currentId]);

  return (
    <div className="flex min-h-0 flex-1 flex-col text-ink">
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={importFile}
      />
      <ProjectBody
        loading={loading}
        error={error}
        actionError={actionError}
        loadingProject={loadingProject}
        exporting={exporting}
        project={project}
        projects={projects}
        renaming={rename.renaming}
        renameValue={rename.renameValue}
        renameError={rename.renameError}
        switcherOpen={switcherOpen}
        switcherQuery={switcherQuery}
        switcherRef={switcherRef}
        mainTab={mainTab}
        section={section}
        onRetry={load}
        onOpenNew={openNew}
        onLoad={openLoad}
        onExport={exportCurrent}
        onToggleSwitcher={() => setSwitcherOpen((open) => !open)}
        onSwitcherQuery={setSwitcherQuery}
        onSwitch={(id) => {
          setCurrentId(id);
          setSwitcherOpen(false);
          rename.cancelRename();
          api.remember(id);
          writeProjectHash(id);
        }}
        onRenameValue={rename.setRenameValue}
        onRenameSubmit={submitRename}
        onRenameCancel={rename.cancelRename}
        onRename={() => {
          rename.startRename(project.name);
          setSwitcherOpen(false);
        }}
        onDelete={() => {
          setDialog('delete');
          setDeleteText('');
        }}
        onMainTab={setMainTab}
        onSection={setSection}
        onProductsCount={onProductsCount}
        onTypesCount={onTypesCount}
      />
      {dialog === 'new' ? (
        <NewProjectDialog
          name={newName}
          error={newError}
          onName={setNewName}
          onCreate={submitNew}
          onClose={() => {
            setDialog(null);
            setNewError('');
          }}
        />
      ) : null}
      {dialog === 'delete' && project ? (
        <DeleteProjectDialog
          project={project}
          typed={deleteText}
          onTyped={setDeleteText}
          onConfirm={submitDelete}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
