import { useEffect, useRef, useState } from 'react';
import { useProjects } from '../hooks/useProjects.js';
import { useProject } from '../hooks/useProject.js';
import { useProducts } from '../hooks/useProducts.js';
import { projectIdFromHash, projectNameError, selectProject } from '../model/project.js';
import { CatalogTabs } from '../components/CatalogTabs.jsx';
import { DeleteProjectDialog } from '../components/DeleteProjectDialog.jsx';
import { NewProjectDialog } from '../components/NewProjectDialog.jsx';
import { ProductCard } from '../components/ProductCard.jsx';
import { ProductsTable } from '../components/ProductsTable.jsx';
import { ProjectHeader } from '../components/ProjectHeader.jsx';

function roleLabel(role) {
  if (role === 'dev') return 'Dev';
  if (role === 'admin') return 'Admin';
  if (role === 'client') return 'Client';
  return role || '';
}

function accountLetter(login) {
  return String(login || '?').trim().slice(0, 1).toUpperCase() || '?';
}

function writeHash(id) {
  const next = id ? `#/projects/${encodeURIComponent(id)}` : '#/projects';
  if (location.hash !== next) {
    history.replaceState(null, '', `${location.pathname}${location.search}${next}`);
  }
}

export function ProjectWorkspacePage({ user, onLogout, usersPath = '' }) {
  const api = useProjects();
  const accountRef = useRef(null);
  const switcherRef = useRef(null);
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
  const [accountOpen, setAccountOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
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
      const requested = projectIdFromHash(location.hash);
      const nextId = selectProject(data.projects, requested, data.currentId);
      setProjects(data.projects);
      setCurrentId(nextId);
      if (nextId) {
        await api.remember(nextId);
        writeHash(nextId);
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
      if (renaming) {
        setRenaming(false);
        setRenameError('');
        return;
      }
      if (switcherOpen || accountOpen) {
        setSwitcherOpen(false);
        setAccountOpen(false);
      }
    }
    function onDocClick(event) {
      if (accountRef.current?.contains(event.target) || switcherRef.current?.contains(event.target)) return;
      setSwitcherOpen(false);
      setAccountOpen(false);
    }
    window.addEventListener('keydown', onKey);
    document.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDocClick);
    };
  }, [dialog, renaming, switcherOpen, accountOpen]);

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
    const nameError = projectNameError(renameValue, projects, project.id);
    if (nameError) {
      setRenameError(nameError);
      return;
    }
    try {
      await api.rename(project.id, renameValue);
      const data = await api.load();
      setProjects(data.projects);
      setRenaming(false);
      setRenameError('');
    } catch (err) {
      setRenameError(err.message);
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
      writeHash(created.id);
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
      writeHash(result.currentId);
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

  let body = null;
  if (loading) {
    body = (
      <p className="text-sm text-muted" role="status">
        Loading…
      </p>
    );
  } else if (error) {
    body = (
      <div className="flex items-center justify-between gap-3 rounded-[10px] bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{error}</p>
        <button type="button" className="h-9 cursor-pointer rounded-[10px] bg-white px-3 font-semibold" onClick={() => load()}>
          Try again
        </button>
      </div>
    );
  } else if (!project) {
    body = (
      <section className="rounded-[14px] border border-line bg-white p-7">
        <h2 className="m-0 font-display text-xl font-bold">No projects yet</h2>
        <button type="button" className="mt-3 h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white" onClick={openNew}>
          + New project
        </button>
      </section>
    );
  } else {
    body = (
      <>
        <div ref={switcherRef}>
          <ProjectHeader
            project={project}
            projects={projects}
            renaming={renaming}
            renameValue={renameValue}
            renameError={renameError}
            switcherOpen={switcherOpen}
            switcherQuery={switcherQuery}
            onToggleSwitcher={() => {
              setSwitcherOpen((open) => !open);
              setAccountOpen(false);
            }}
            onSwitcherQuery={setSwitcherQuery}
            onSwitch={(id) => {
              setCurrentId(id);
              setSwitcherOpen(false);
              setSelectedProductId(null);
              setNotice('');
              setRenaming(false);
              api.remember(id);
              writeHash(id);
            }}
            onRenameValue={setRenameValue}
            onRenameSubmit={submitRename}
            onRenameCancel={() => {
              setRenaming(false);
              setRenameError('');
            }}
            onNew={openNew}
            onRename={() => {
              setRenaming(true);
              setRenameValue(project.name);
              setRenameError('');
              setSwitcherOpen(false);
            }}
            onDelete={() => {
              setDialog('delete');
              setDeleteText('');
            }}
          />
        </div>
        <div className="mt-3 mb-4 flex gap-4 border-b border-line" role="tablist" aria-label="Project">
          {[
            ['catalog', 'Catalog'],
            ['dialogue', 'Dialogue'],
            ['placement', 'Placement'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`-mb-px cursor-pointer border-0 border-b-2 bg-transparent px-0.5 pt-2 pb-2.5 font-semibold ${mainTab === id ? 'border-ember text-ink' : 'border-transparent text-muted'}`}
              role="tab"
              aria-selected={mainTab === id}
              onClick={() => {
                setMainTab(id);
                setNotice('');
                if (id !== 'catalog') setSelectedProductId(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {notice ? (
          <p className="text-sm text-muted" role="status">
            {notice}
          </p>
        ) : null}
        {mainTab === 'catalog' ? (
          <>
            <CatalogTabs
              counts={project.counts}
              section={section}
              onSelect={(id) => {
                setSection(id);
                setNotice('');
                if (id !== 'products') setSelectedProductId(null);
              }}
            />
            {section === 'products' ? (
              <div className={selected ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]' : ''}>
                <div>
                  <ProductsTable
                    project={project}
                    products={products}
                    query={query}
                    chip={chip}
                    selectedId={selectedProductId}
                    onQuery={setQuery}
                    onChip={setChip}
                    onOpen={openProduct}
                  />
                </div>
                {selected ? (
                  <ProductCard
                    product={selected}
                    depth={depth}
                    onDepth={setDepth}
                    onSave={saveProduct}
                    onClose={() => setSelectedProductId(null)}
                  />
                ) : null}
              </div>
            ) : (
              <p className="mt-4 text-muted">Not built yet</p>
            )}
          </>
        ) : (
          <p className="mt-4 text-muted">Not built yet</p>
        )}
      </>
    );
  }

  return (
    <div className="min-h-full px-4 py-5 text-ink sm:px-7">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <h1 className="m-0 border-l-4 border-orange pl-3.5 font-display text-[26px] font-semibold tracking-tight">Projects</h1>
        <div className="relative" ref={accountRef}>
          <button
            type="button"
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-white py-0 pr-2.5 pl-1"
            aria-expanded={accountOpen}
            aria-haspopup="menu"
            onClick={() => {
              setAccountOpen((open) => !open);
              setSwitcherOpen(false);
            }}
          >
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-orange text-sm font-semibold text-white" aria-hidden="true">
              {accountLetter(user?.login)}
            </span>
            <span>{user?.login || ''}</span>
            <span className="rounded-full bg-amber-soft px-2 py-0.5 text-xs font-semibold text-amber-ink">{roleLabel(user?.role)}</span>
            <svg className="size-3.5" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          {accountOpen ? (
            <div className="absolute top-[calc(100%+8px)] right-0 z-10 flex min-w-[220px] flex-col rounded-[14px] border border-line bg-white p-1.5 shadow-sm" role="menu">
              <button
                type="button"
                className="cursor-pointer rounded-lg border-0 bg-transparent px-3 py-2.5 text-left hover:bg-[#f6f1e6]"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  if (usersPath) location.hash = usersPath;
                }}
              >
                Users and rights
              </button>
              {['Settings', 'Versions and log', 'Link map'].map((label) => (
                <button
                  key={label}
                  type="button"
                  className="cursor-pointer rounded-lg border-0 bg-transparent px-3 py-2.5 text-left hover:bg-[#f6f1e6]"
                  role="menuitem"
                  onClick={() => {
                    setAccountOpen(false);
                    setNotice('Not built yet');
                  }}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                className="cursor-pointer rounded-lg border-0 bg-transparent px-3 py-2.5 text-left hover:bg-[#f6f1e6]"
                role="menuitem"
                onClick={() => {
                  setAccountOpen(false);
                  onLogout();
                }}
              >
                Log out
              </button>
            </div>
          ) : null}
        </div>
      </header>
      {body}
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
