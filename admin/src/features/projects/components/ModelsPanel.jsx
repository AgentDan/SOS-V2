import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { useModels } from '../hooks/useModels.js';
import { DeleteModelDialog, RenameModelDialog, ReplaceModelDialog, UploadModelDialog } from './ModelDialogs.jsx';
import { ModelsTable } from './ModelsTable.jsx';

export function ModelsPanel({ projectId, onCount }) {
  const modelsApi = useModels(projectId);
  const [dialog, setDialog] = useState(null);
  const [selected, setSelected] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!modelsApi.loading && !modelsApi.error && !modelsApi.storageOff) onCount?.(modelsApi.models.length);
  }, [modelsApi.loading, modelsApi.error, modelsApi.storageOff, modelsApi.models.length, onCount]);

  async function download(model) {
    setActionError('');
    try {
      await modelsApi.download(model);
    } catch (err) {
      setActionError(err.message);
    }
  }

  if (modelsApi.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (modelsApi.storageOff) {
    return (
      <p className="mt-4 rounded-lg bg-amber-soft px-3 py-2 text-amber-ink" role="status">
        Storage is not configured. Ask a developer to set the S3 variables.
      </p>
    );
  }

  if (modelsApi.error) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{modelsApi.error}</p>
        <Button kind="secondary" onClick={() => modelsApi.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mt-3.5">
      <div className="mb-3.5 flex justify-end">
        <Button onClick={() => { setSelected(null); setDialog('upload'); }}>+ Upload model</Button>
      </div>
      {actionError ? <p className="mb-3 text-danger" role="alert">{actionError}</p> : null}
      <ModelsTable
        models={modelsApi.models}
        onDownload={download}
        onReplace={(model) => { setSelected(model); setDialog('replace'); }}
        onRename={(model) => { setSelected(model); setDialog('rename'); }}
        onDelete={(model) => { setSelected(model); setDialog('delete'); }}
      />
      {dialog === 'upload' ? (
        <UploadModelDialog onUpload={modelsApi.upload} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === 'replace' && selected ? (
        <ReplaceModelDialog model={selected} onReplace={modelsApi.replace} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === 'rename' && selected ? (
        <RenameModelDialog model={selected} onRename={modelsApi.rename} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === 'delete' && selected ? (
        <DeleteModelDialog model={selected} onDelete={modelsApi.remove} onClose={() => setDialog(null)} />
      ) : null}
    </div>
  );
}
