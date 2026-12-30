'use client';

import { useEffect, useState } from 'react';

export function useAdminCsrf(): string {
  const [token, setToken] = useState('');
  useEffect(() => {
    fetch('/api/auth/me?scope=admin', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j?.data?.csrfToken) setToken(j.data.csrfToken);
      })
      .catch(() => {});
  }, []);
  return token;
}
