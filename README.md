# MonCartable — Application mobile (PWA) pour préparer son cartable

**MonCartable** est une application web installable sur téléphone (iOS & Android, sans passer par l'App Store ni le Play Store). Tu peux envoyer un simple lien à tes amis pour qu'ils l'installent sur leur écran d'accueil.

## Fonctionnalités
- **Connexion ÉcoleDirecte** (identifiant + mot de passe + validation QCM de sécurité)
- **Connexion Pronote** (identifiants directs ou **QR Code** pour les établissements avec ENT)
- **Mode Démo / Emploi du temps manuel** modifiable à volonté
- **Questionnaire interactif matière par matière** (Français, Maths, Histoire-Géo, EPS, SVT, etc.) avec suggestions rapides et ajouts personnalisés
- **Liste du cartable au quotidien** : choix **Matin**, **Après-midi** ou **Les deux** (dédupliqué automatiquement), avec cases à cocher et barre de progression
- **Ajouts ponctuels à une date précise** (blouse, autorisation signée, clé USB, etc.) qui apparaissent uniquement le jour choisi

## Lancer en local
```bash
npm install
npm run build
npm start
```
L'application est ensuite accessible sur `http://localhost:3001`.

## Mettre l'appli en ligne pour envoyer un lien aux téléphones (gratuit)
Pour que n'importe qui puisse installer l'appli sur iPhone ou Android depuis un lien HTTPS :
1. Mets ce dossier sur **GitHub** (dépôt public ou privé).
2. Crée un compte gratuit sur **https://render.com** (ou **Railway**).
3. Clique sur **New + → Blueprint** (ou **Web Service**), sélectionne ton dépôt GitHub : Render détecte automatiquement `render.yaml`, construit et démarre l'application.
4. Tu obtiens un lien public du type `https://mon-cartable.onrender.com` que tu peux envoyer par message !
   - **Sur iPhone (Safari)** : Ouvrir le lien → bouton Partager → *Sur l'écran d'accueil*.
   - **Sur Android (Chrome)** : Ouvrir le lien → *Installer l'application*.
