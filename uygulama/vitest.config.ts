import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // API/SQLite testlerinin aynı anda çok sayıda başlatılması bu bilgisayarda
    // 5 saniyelik test sınırını aşıyor. Sınırı uzatmadan işçi sayısını kısıtla.
    maxWorkers: 2,
  },
});
