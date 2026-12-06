# CamShop

## Structure

```
CamShop/
├── backend/    # API / serveur (Python)
├── frontend/   # Application client (Node)
├── docs/       # Documentation
└── README.md
```

## Démarrage

### Backend (Python)

```bash
cd backend
python -m venv .venv
# Windows : .venv\Scripts\activate   |   Linux/macOS : source .venv/bin/activate
pip install -r requirements.txt
```

Pour le développement local, copier `.env.example` en `.env` et configurer les
variables locales. Si `DATABASE_URL` est omise, le backend utilise SQLite.

Le déploiement du backend sur Render est décrit dans
[`docs/deploiement-backend-render.md`](docs/deploiement-backend-render.md).
La configuration Vercel reste documentée dans
[`docs/deploiement-backend-vercel.md`](docs/deploiement-backend-vercel.md).

### Frontend (Node)

```bash
cd frontend
npm install
npm run dev
```
