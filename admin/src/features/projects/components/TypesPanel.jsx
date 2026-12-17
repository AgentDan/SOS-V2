import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { useTypes } from '../hooks/useTypes.js';
import { AddTypeDialog, DeleteTypeDialog, RenameTypeDialog } from './TypeDialogs.jsx';

export function TypesPanel({ projectId, onCount, onRenamed }) {
  const list = useTypes(projectId);
  const [dialog, setDialog] = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!list.loading && !list.error) onCount?.(list.types.length);
  }, [list.loading, list.error, list.types.length, onCount]);

  if (list.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (list.error) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{list.error}</p>
        <Button kind="secondary" onClick={() => list.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mt-3.5">
      <div className="mb-3.5 flex justify-end">
        <Button onClick={() => setDialog('add')}>+ Add type</Button>
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Type</Th>
            <Th>Products</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {list.types.length ? (
            list.types.map((type) => (
              <tr key={type.id}>
                <Td className="font-semibold">{type.name}</Td>
                <Td>{type.productCount}</Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      kind="secondary"
                      onClick={() => {
                        setSelected(type);
                        setDialog('rename');
                      }}
                    >
                      Rename
                    </Button>
                    <Button
                      kind="danger"
                      onClick={() => {
                        setSelected(type);
                        setDialog('delete');
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </Td>
              </tr>
            ))
          ) : (
            <tr>
              <Td colSpan="3" className="text-ui text-muted">
                <span className="flex flex-wrap items-center gap-3">
                  No types yet
                  <Button onClick={() => setDialog('add')}>+ Add type</Button>
                </span>
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
      {dialog === 'add' ? (
        <AddTypeDialog onCreate={list.create} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === 'rename' && selected ? (
        <RenameTypeDialog
          type={selected}
          onRename={async (name) => {
            await list.rename(selected.id, name);
            onRenamed?.();
          }}
          onClose={() => {
            setDialog(null);
            setSelected(null);
          }}
        />
      ) : null}
      {dialog === 'delete' && selected ? (
        <DeleteTypeDialog
          type={selected}
          onDelete={async () => {
            await list.remove(selected.id);
            setDialog(null);
            setSelected(null);
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
