import { useEffect, useRef, useState } from 'react';
import { useProjects } from '../hooks/useProjects.js';
import { useProject } from '../hooks/useProject.js';
import { useProducts } from '../hooks/useProducts.js';
import { useRenameProject } from '../hooks/useRenameProject.js';
import { pickRememberedProject, writeProjectHash } from '../hooks/useRememberedProject.js';
import { projectNameError } from '../model/project.js';
import { DeleteProjectDialog } from '../components/DeleteProjectDialog.jsx';
import { NewProjectDialog } from '../components/NewProjectDialog.jsx';
import { ProjectBody } from '../components/ProjectBody.jsx';

export function ProjectWorkspacePage() {
  const api = useProjects();
  const switcherRef = useRef(null);
  const rename = useRenameProject();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [mainTab, setMainTab] = useState('catalog');
  const [section, setSection] = useState('products');
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState('all');
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [depth, setDepth] = useState('');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherQuery, setSwitcherQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState(null);
  const [newName, setNewName] = useState('');
  const [newMode, setNewMode] = useState('empty');
  const [copyFromId, setCopyFromId] = useState('');
  const [newError, setNewError] = useState('');
  const [deleteText, setDeleteText] = useState('');

  const project = useProject(projects, currentId);
  const products = useProducts(project, { query, chip });
  const selected = project?.products.find((item) => item.id === selectedProductId) || null;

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
    setNewMode('empty');
    setNewError('');
    setCopyFromId(projects.find((item) => item.id !== currentId)?.id || projects[0]?.id || '');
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
    if (newMode === 'copy' && !copyFromId) {
      setNewError('Choose a project to copy');
      return;
    }
    try {
      const created = await api.create({
        name: newName,
        copyFromId: newMode === 'copy' ? copyFromId : null,
      });
      const data = await api.load();
      setProjects(data.projects);
      setCurrentId(created.id);
      setDialog(null);
      setSelectedProductId(null);
      setMainTab('catalog');
      setSection('products');
      writeProjectHash(created.id);
    } catch (err) {
      setNewError(err.message);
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
      setSelectedProductId(null);
      writeProjectHash(result.currentId);
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveProduct() {
    if (!project || !selectedProductId) return;
    try {
      await api.saveProduct(project.id, selectedProductId, { depthMm: depth });
      const data = await api.load();
      setProjects(data.projects);
      const next = useProject(data.projects, project.id)?.products.find((item) => item.id === selectedProductId);
      if (next) setDepth(String(next.depthMm));
    } catch (err) {
      setNotice(err.message);
    }
  }

  function openProduct(id) {
    const product = project?.products.find((item) => item.id === id);
    if (!product) return;
    setSelectedProductId(id);
    setDepth(String(product.depthMm ?? ''));
    setSection('products');
    setMainTab('catalog');
  }

  return (
    <div className="min-h-full text-ink">
      <ProjectBody
        loading={loading}
        error={error}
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
        query={query}
        chip={chip}
        selected={selected}
        selectedProductId={selectedProductId}
        depth={depth}
        products={products}
        notice={notice}
        onRetry={load}
        onOpenNew={openNew}
        onToggleSwitcher={() => setSwitcherOpen((open) => !open)}
        onSwitcherQuery={setSwitcherQuery}
        onSwitch={(id) => {
          setCurrentId(id);
          setSwitcherOpen(false);
          setSelectedProductId(null);
          setNotice('');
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
        onMainTab={(id) => {
          setMainTab(id);
          setNotice('');
          if (id !== 'catalog') setSelectedProductId(null);
        }}
        onSection={(id) => {
          setSection(id);
          setNotice('');
          if (id !== 'products') setSelectedProductId(null);
        }}
        onQuery={setQuery}
        onChip={setChip}
        onOpenProduct={openProduct}
        onDepth={setDepth}
        onSaveProduct={saveProduct}
        onCloseProduct={() => setSelectedProductId(null)}
      />
      {dialog === 'new' ? (
        <NewProjectDialog
          projects={projects}
          name={newName}
          mode={newMode}
          copyFromId={copyFromId}
          error={newError}
          onName={setNewName}
          onMode={setNewMode}
          onCopyFrom={setCopyFromId}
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
