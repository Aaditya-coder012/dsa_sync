import { useCallback, useEffect, useState } from 'react';
import { fetchPlatforms, updatePreferences } from '../services/platformService.js';
import { useAuth } from './useAuth.js';
import { PLATFORMS } from '../constants/platforms.js';

export function usePlatforms() {
  const { setUser } = useAuth();
  const [platforms, setPlatforms] = useState(PLATFORMS);
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchPlatforms().then((list) => setPlatforms(PLATFORMS.filter((p) => list.some((l) => l.id === p.id)))).catch(() => {}); }, []);

  const save = useCallback(async (prefs) => {
    setSaving(true);
    try {
      const user = await updatePreferences(prefs);
      setUser(user);
      return user;
    } finally { setSaving(false); }
  }, [setUser]);

  return { platforms, saving, save };
}
