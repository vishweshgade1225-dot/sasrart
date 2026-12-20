import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { DEFAULT_INSTAGRAM, DEFAULT_WHATSAPP } from '../lib/whatsapp.js';

const fallbackSettings = {
  brand_name: 'SASRART', tagline: 'Art to admire. Jewelry to treasure.', hero_heading: 'Art to admire. Jewelry to treasure.',
  hero_images: [], featured_category_ids: [], instagram_url: DEFAULT_INSTAGRAM, whatsapp_number: DEFAULT_WHATSAPP,
};

const SiteContext = createContext(null);

export function SiteProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([api.getSettings(), api.listCategories()]);
      setSettings(s || fallbackSettings);
      setCategories(c);
      setError(null);
    } catch (e) {
      setError(e);
      setSettings((prev) => prev || fallbackSettings);
    }
  }, []);

  useEffect(() => {
    refresh();
    // Pick up the owner's latest changes when a visitor returns to the tab.
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  return (
    <SiteContext.Provider value={{ settings: settings || fallbackSettings, loaded: Boolean(settings), categories, error, refresh }}>
      {children}
    </SiteContext.Provider>
  );
}

export const useSite = () => useContext(SiteContext);
