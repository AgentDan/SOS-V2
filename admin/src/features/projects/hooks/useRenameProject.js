import { useState } from 'react';
import { projectNameError } from '../model/project.js';

export function useRenameProject() {
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');

  function startRename(name) {
    setRenaming(true);
    setRenameValue(name);
    setRenameError('');
  }

  function cancelRename() {
    setRenaming(false);
    setRenameError('');
  }

  function validateRename(projects, projectId) {
    const nameError = projectNameError(renameValue, projects, projectId);
    if (nameError) {
      setRenameError(nameError);
      return false;
    }
    return true;
  }

  return {
    renaming,
    renameValue,
    renameError,
    setRenameValue,
    setRenameError,
    startRename,
    cancelRename,
    validateRename,
    finishRename() {
      setRenaming(false);
      setRenameError('');
    },
  };
}
