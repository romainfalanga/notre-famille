# Guide de Déploiement - Arbre Généalogique

## Variables d'environnement requises

Votre application nécessite ces variables d'environnement pour fonctionner:

```
VITE_SUPABASE_URL=https://0ec90b57d6e95fcbda19832f.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJib2x0IiwicmVmIjoiMGVjOTBiNTdkNmU5NWZjYmRhMTk4MzJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg4ODE1NzQsImV4cCI6MTc1ODg4MTU3NH0.9I8-U0x86Ak8t2DGaIk0HfvTSLsAyzdnz-Nw00mMkKw
```

## Déploiement sur Netlify

1. Connectez votre dépôt Git à Netlify
2. Netlify détectera automatiquement la configuration depuis `netlify.toml`
3. **IMPORTANT**: Ajoutez les variables d'environnement:
   - Allez dans: Site settings → Build & deploy → Environment
   - Ajoutez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`
4. Redéployez votre site après avoir ajouté les variables

## Déploiement sur Vercel

1. Connectez votre dépôt Git à Vercel
2. Vercel utilisera la configuration dans `vercel.json`
3. **IMPORTANT**: Ajoutez les variables d'environnement:
   - Allez dans: Settings → Environment Variables
   - Ajoutez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`
4. Redéployez votre site après avoir ajouté les variables

## Pourquoi la page est blanche?

Si vous voyez une page blanche, c'est probablement parce que:

1. **Les variables d'environnement ne sont pas configurées** sur votre plateforme de déploiement
   - Solution: Ajoutez les variables ci-dessus dans les paramètres de votre hébergeur

2. **Le build a été fait sans les variables d'environnement**
   - Solution: Redéployez après avoir ajouté les variables

3. **Erreur de base de données Supabase**
   - Vérifiez que votre base de données Supabase est active
   - Vérifiez les logs de la console dans votre navigateur (F12)

## Vérifier les erreurs

Pour voir les erreurs:
1. Ouvrez votre site
2. Appuyez sur F12 pour ouvrir la console
3. Regardez l'onglet "Console" pour voir les erreurs
4. Partagez ces erreurs si le problème persiste

## Test local

Pour tester localement avant de déployer:
```bash
npm run build
npm run preview
```
Puis ouvrez http://localhost:4173
