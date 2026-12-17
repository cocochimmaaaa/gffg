# Ryzensbs

/skill:migrate-external-project Source: code archive. Migrate the attached project into Lovable.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://ryzensbs.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/7a23db89-510f-4538-a669-2a442086e09b).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Base de données (Supabase « ranked-surfers »)

Le jeu n'utilise plus la table clé/valeur `rs_store` : comptes, sessions, file d'attente,
matchs et Elo sont dans le schéma privé `rs` du projet Supabase `lttjiantnewghjpoxghv`
(SQL dans `supabase/migrations/`). Le serveur `/api/*` appelle uniquement les fonctions
`public.rs_*`, qui vérifient la session et appliquent les règles dans une transaction.

- Variables (facultatives, valeurs par défaut déjà dans le code) :
  `RS_SUPABASE_URL`, `RS_SUPABASE_KEY` (clé *publishable*, pas besoin de la clé secrète).
- Devenir admin : se connecter, puis entrer le code admin dans la barre « Code ».
  Changer ce code : `update rs.settings set value = extensions.crypt('nouveau-code', extensions.gen_salt('bf'))
  where key = 'admin_code_hash';`
- Temps réel : `public/assets/rs-live.js` remplace le WebSocket `/ws` (absent de l'hébergement)
  par un sondage HTTP rapide pendant les matchs.

### Mode 2v2

- Choix « 1v1 / 2v2 » au-dessus du bouton de recherche (`public/assets/rs-duo.js`).
- La file 2v2 attend 4 joueurs ; équipes équilibrées par Elo 2v2 (1er + 4e contre 2e + 3e).
- L'équipe dont le meilleur joueur va le plus loin gagne. La manche s'arrête dès qu'une équipe
  entièrement éliminée est dépassée par l'autre (ou quand tout le monde est tombé).
- Elo 2v2 séparé (`rating2`…), classement 2v2 via le bouton « Classement 2v2 ».
- Le site (prévu pour du 1v1) voit le match comme « toi contre l'équipe adverse » ;
  le panneau d'équipe affiche les 4 joueurs en direct.
