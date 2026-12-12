import { defineConfig } from 'vite';
export default defineConfig({
  // A linked dependency tree must share the renderer's hook dispatcher.
  resolve:{dedupe:['react','react-dom']},
  build:{outDir:'dist/client',target:'es2022'},
  server:{fs:{deny:['.env','.env.*','*.{crt,pem,key}','**/.git/**','**/data/**','**/server/**','**/migrations/**','**/var/**','**/*.sqlite*']}}
});
