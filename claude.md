# CLAUDE.md — Scool Project Intelligence

> Ce fichier est le contexte principal lu par Claude Sonnet pour assister
> le développement, les reviews, les déploiements et la maintenance du projet Scool.
> Il doit être maintenu à jour à chaque évolution structurelle du projet.

---

## 1. Vision produit

**Scool** est une plateforme SaaS multi-tenant de gestion scolaire.
Une seule instance héberge N écoles, chacune isolée par `school_id`.

### Rôles utilisateurs

| Rôle | Interface | Capacités principales |
|---|---|---|
| `super_admin` | Web (Next.js) | Créer/gérer les écoles, onboarding |
| `school_admin` | Web (Next.js) | Calendrier examens, validation paiements (3 trimestres), gestion classes/profs |
| `teacher` | Mobile (React Native / Expo) | Saisir devoirs pour ses classes |
| `parent` | Mobile | Consulter EDT, devoirs, notes, moyennes par trimestre |
| `student` | Mobile | Idem parent (vue personnelle) |

### Règle d'isolation multi-tenant
**Toutes les queries Prisma doivent inclure `where: { schoolId }` sans exception.**
Le `schoolId` est extrait du JWT à chaque requête via le middleware `withSchool`.

---

## 2. Stack technique

### Monorepo
```
scool/
├── apps/
│   ├── web/          # Next.js 14 — Admin (super_admin + school_admin)
│   ├── api/          # Node.js + Fastify — REST API partagée
│   └── mobile/       # Expo (React Native) — Teacher + Parent/Student
├── packages/
│   └── shared/       # Types TypeScript partagés, constantes, helpers
├── docker-compose.yml
├── docker-compose.prod.yml
└── CLAUDE.md         # ce fichier
```

### Apps
- **web** : Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui
- **api** : Node.js 18+, Fastify, Prisma ORM, PostgreSQL, JWT (jose)
- **mobile** : Expo SDK 51+, Expo Router, TypeScript, NativeWind

### Infrastructure
- **VM OVH** : Ubuntu 22.04, Docker + Docker Compose, Nginx reverse proxy
- **CI/CD** : GitHub Actions → SSH deploy sur OVH
- **Base de données** : PostgreSQL 15 (container Docker en dev, volume persistant en prod)
- **Notifications** : Firebase Cloud Messaging (FCM)
- **Secrets** : GitHub Secrets → injectés en variables d'environnement Docker

---

## 3. Schéma de base de données (Prisma)

```prisma
// packages/shared/prisma/schema.prisma

model School {
  id        String   @id @default(cuid())
  name      String
  slug      String   @unique  // utilisé dans les URLs et le JWT
  createdAt DateTime @default(now())

  users     User[]
  classes   Class[]
  subjects  Subject[]
  exams     Exam[]
  payments  Payment[]
}

model User {
  id        String   @id @default(cuid())
  email     String
  password  String   // bcrypt
  role      Role
  firstName String
  lastName  String
  schoolId  String
  school    School   @relation(fields: [schoolId], references: [id])
  createdAt DateTime @default(now())

  // Relations selon rôle
  taughtClasses ClassTeacher[]   // si teacher
  children      StudentParent[]  @relation("ParentRelation")  // si parent
  parentOf      StudentParent[]  @relation("StudentRelation") // si student

  @@unique([email, schoolId])
}

enum Role {
  SUPER_ADMIN
  SCHOOL_ADMIN
  TEACHER
  PARENT
  STUDENT
}

model Class {
  id        String   @id @default(cuid())
  name      String   // ex: "6ème A"
  level     String   // ex: "6ème"
  schoolId  String
  school    School   @relation(fields: [schoolId], references: [id])

  teachers  ClassTeacher[]
  students  ClassStudent[]
  schedules Schedule[]
  homeworks Homework[]
  exams     Exam[]
}

model ClassTeacher {
  classId   String
  teacherId String
  subjectId String
  class     Class   @relation(fields: [classId], references: [id])
  teacher   User    @relation(fields: [teacherId], references: [id])
  subject   Subject @relation(fields: [subjectId], references: [id])

  @@id([classId, teacherId, subjectId])
}

model ClassStudent {
  classId   String
  studentId String
  class     Class @relation(fields: [classId], references: [id])
  student   User  @relation(fields: [studentId], references: [id])

  @@id([classId, studentId])
}

model StudentParent {
  parentId  String
  studentId String
  parent    User @relation("ParentRelation",  fields: [parentId],  references: [id])
  student   User @relation("StudentRelation", fields: [studentId], references: [id])

  @@id([parentId, studentId])
}

model Subject {
  id       String @id @default(cuid())
  name     String // ex: "Mathématiques"
  schoolId String
  school   School @relation(fields: [schoolId], references: [id])

  classTeachers ClassTeacher[]
  homeworks     Homework[]
  exams         Exam[]
  grades        Grade[]
}

model Schedule {
  id        String   @id @default(cuid())
  classId   String
  class     Class    @relation(fields: [classId], references: [id])
  dayOfWeek Int      // 1=Lundi … 6=Samedi
  startTime String   // "08:00"
  endTime   String   // "09:00"
  subjectId String
  teacherId String
  room      String?
}

model Homework {
  id          String   @id @default(cuid())
  title       String
  description String
  dueDate     DateTime
  classId     String
  class       Class    @relation(fields: [classId], references: [id])
  subjectId   String
  subject     Subject  @relation(fields: [subjectId], references: [id])
  teacherId   String
  schoolId    String
  createdAt   DateTime @default(now())
}

model Exam {
  id        String   @id @default(cuid())
  title     String
  date      DateTime
  startTime String
  endTime   String
  classId   String
  class     Class    @relation(fields: [classId], references: [id])
  subjectId String
  subject   Subject  @relation(fields: [subjectId], references: [id])
  trimester Int      // 1, 2, ou 3
  schoolId  String
  school    School   @relation(fields: [schoolId], references: [id])

  grades    Grade[]
}

model Grade {
  id        String  @id @default(cuid())
  value     Float   // note sur 20
  studentId String
  examId    String
  subjectId String
  trimester Int
  schoolId  String
  exam      Exam    @relation(fields: [examId], references: [id])
  subject   Subject @relation(fields: [subjectId], references: [id])

  @@unique([studentId, examId])
}

model Payment {
  id        String        @id @default(cuid())
  studentId String
  trimester Int           // 1, 2, ou 3
  status    PaymentStatus @default(PENDING)
  paidAt    DateTime?
  amount    Float
  schoolId  String
  school    School        @relation(fields: [schoolId], references: [id])
  createdAt DateTime      @default(now())

  @@unique([studentId, trimester, schoolId])
}

enum PaymentStatus {
  PENDING
  VALIDATED
  REJECTED
}
```

---

## 4. API — Routes et conventions

### Base URL
- Dev : `http://localhost:3001`
- Prod : `https://api.scool.yourdomain.com`

### Auth
```
POST /auth/login          → { token, user }
POST /auth/refresh        → { token }
POST /auth/logout
```

### Conventions de réponse
```typescript
// Succès
{ data: T, meta?: { total, page, limit } }

// Erreur
{ error: { code: string, message: string } }
```

### Routes métier (toutes protégées par JWT + rôle)

```
# Admin école
GET    /admin/classes
POST   /admin/classes
GET    /admin/students
POST   /admin/students
GET    /admin/payments?trimester=1
PATCH  /admin/payments/:id/validate
GET    /admin/exams
POST   /admin/exams

# Professeur
GET    /teacher/classes          → ses classes uniquement
POST   /teacher/homeworks        → { title, description, dueDate, classId, subjectId }
GET    /teacher/homeworks

# Parent / Élève
GET    /student/:studentId/schedule
GET    /student/:studentId/homeworks
GET    /student/:studentId/exams
GET    /student/:studentId/grades?trimester=1
GET    /student/:studentId/average?trimester=1
```

### Middleware à appliquer sur toutes les routes protégées
```typescript
// apps/api/src/middlewares/auth.ts
// 1. Vérifier le JWT
// 2. Extraire { userId, role, schoolId }
// 3. Attacher à request.user
// 4. TOUJOURS filtrer les données par schoolId
```

---

## 5. Docker Compose

### Dev (`docker-compose.yml`)
```yaml
version: '3.9'
services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: scool_dev
      POSTGRES_USER: scool
      POSTGRES_PASSWORD: scool_dev_password
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  api:
    build:
      context: ./apps/api
      dockerfile: Dockerfile.dev
    ports:
      - "3001:3001"
    environment:
      DATABASE_URL: postgresql://scool:scool_dev_password@postgres:5432/scool_dev
      JWT_SECRET: dev_secret_change_in_prod
      NODE_ENV: development
    volumes:
      - ./apps/api:/app
      - /app/node_modules
    depends_on:
      - postgres
    command: yarn dev

  web:
    build:
      context: ./apps/web
      dockerfile: Dockerfile.dev
    ports:
      - "3000:3000"
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:3001
      NODE_ENV: development
    volumes:
      - ./apps/web:/app
      - /app/node_modules
    command: yarn dev

volumes:
  postgres_data:
```

### Prod (`docker-compose.prod.yml`)
```yaml
version: '3.9'
services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped
    networks:
      - internal

  api:
    image: ghcr.io/${GITHUB_REPOSITORY}/api:${IMAGE_TAG}
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      JWT_SECRET: ${JWT_SECRET}
      NODE_ENV: production
    depends_on:
      - postgres
    restart: unless-stopped
    networks:
      - internal
      - web

  web:
    image: ghcr.io/${GITHUB_REPOSITORY}/web:${IMAGE_TAG}
    environment:
      NEXT_PUBLIC_API_URL: ${API_URL}
      NODE_ENV: production
    restart: unless-stopped
    networks:
      - web

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
      - certbot_data:/var/www/certbot:ro
    depends_on:
      - web
      - api
    restart: unless-stopped
    networks:
      - web

  certbot:
    image: certbot/certbot
    volumes:
      - certbot_data:/var/www/certbot
      - ./nginx/ssl:/etc/ssl/certs/certbot
    command: certonly --webroot --webroot-path=/var/www/certbot --email ${SSL_EMAIL} --agree-tos --no-eff-email -d ${DOMAIN} -d api.${DOMAIN}

volumes:
  postgres_data:
  certbot_data:

networks:
  internal:
  web:
```

---

## 6. GitHub Actions — CI/CD Pipeline

### Fichier : `.github/workflows/deploy.yml`

```yaml
name: CI/CD — Build & Deploy

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

env:
  REGISTRY: ghcr.io
  IMAGE_PREFIX: ghcr.io/${{ github.repository }}

jobs:
  # ─── 1. Tests & Lint ───────────────────────────────────────────────
  test:
    name: Lint & Test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'yarn'

      - run: yarn install --frozen-lockfile

      - name: Lint
        run: yarn lint

      - name: Type check API
        run: yarn workspace @scool/api tsc --noEmit

      - name: Type check Web
        run: yarn workspace @scool/web tsc --noEmit

  # ─── 2. Build & Push Docker images ────────────────────────────────
  build:
    name: Build Docker Images
    runs-on: ubuntu-latest
    needs: test
    if: github.ref == 'refs/heads/main'
    permissions:
      contents: read
      packages: write

    steps:
      - uses: actions/checkout@v4

      - name: Login to GitHub Container Registry
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Set image tag
        id: tag
        run: echo "TAG=$(echo ${{ github.sha }} | cut -c1-7)" >> $GITHUB_OUTPUT

      - name: Build & push API
        uses: docker/build-push-action@v5
        with:
          context: ./apps/api
          push: true
          tags: |
            ${{ env.IMAGE_PREFIX }}/api:${{ steps.tag.outputs.TAG }}
            ${{ env.IMAGE_PREFIX }}/api:latest

      - name: Build & push Web
        uses: docker/build-push-action@v5
        with:
          context: ./apps/web
          push: true
          tags: |
            ${{ env.IMAGE_PREFIX }}/web:${{ steps.tag.outputs.TAG }}
            ${{ env.IMAGE_PREFIX }}/web:latest
          build-args: |
            NEXT_PUBLIC_API_URL=${{ secrets.API_URL }}

    outputs:
      image_tag: ${{ steps.tag.outputs.TAG }}

  # ─── 3. Deploy sur VM OVH ─────────────────────────────────────────
  deploy:
    name: Deploy to OVH
    runs-on: ubuntu-latest
    needs: build
    if: github.ref == 'refs/heads/main'
    environment: production

    steps:
      - uses: actions/checkout@v4

      - name: Copy docker-compose.prod.yml to server
        uses: appleboy/scp-action@v0.1.7
        with:
          host: ${{ secrets.OVH_HOST }}
          username: ${{ secrets.OVH_USER }}
          key: ${{ secrets.OVH_SSH_KEY }}
          source: "docker-compose.prod.yml,nginx/"
          target: "/opt/scool"

      - name: Deploy via SSH
        uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.OVH_HOST }}
          username: ${{ secrets.OVH_USER }}
          key: ${{ secrets.OVH_SSH_KEY }}
          script: |
            cd /opt/scool

            # Écrire le fichier .env depuis les secrets
            cat > .env << EOF
            POSTGRES_DB=${{ secrets.POSTGRES_DB }}
            POSTGRES_USER=${{ secrets.POSTGRES_USER }}
            POSTGRES_PASSWORD=${{ secrets.POSTGRES_PASSWORD }}
            JWT_SECRET=${{ secrets.JWT_SECRET }}
            API_URL=${{ secrets.API_URL }}
            DOMAIN=${{ secrets.DOMAIN }}
            SSL_EMAIL=${{ secrets.SSL_EMAIL }}
            GITHUB_REPOSITORY=${{ github.repository }}
            IMAGE_TAG=${{ needs.build.outputs.image_tag }}
            EOF

            # Login GHCR depuis le serveur
            echo "${{ secrets.GITHUB_TOKEN }}" | docker login ghcr.io -u ${{ github.actor }} --password-stdin

            # Pull nouvelles images
            docker compose -f docker-compose.prod.yml pull

            # Redémarrer sans downtime (rolling update)
            docker compose -f docker-compose.prod.yml up -d --remove-orphans

            # Migrations Prisma
            docker compose -f docker-compose.prod.yml exec -T api npx prisma migrate deploy

            # Nettoyage images inutilisées
            docker image prune -f
```

---

## 7. GitHub Secrets à configurer

Aller dans **Settings → Secrets and variables → Actions** du repo et créer :

| Secret | Description | Exemple |
|---|---|---|
| `OVH_HOST` | IP publique de la VM OVH | `51.x.x.x` |
| `OVH_USER` | Utilisateur SSH | `ubuntu` |
| `OVH_SSH_KEY` | Clé SSH privée (ED25519) | `-----BEGIN OPENSSH...` |
| `POSTGRES_DB` | Nom de la base prod | `scool_prod` |
| `POSTGRES_USER` | User PostgreSQL | `scool` |
| `POSTGRES_PASSWORD` | Mot de passe fort | `...` |
| `JWT_SECRET` | Secret JWT (min 64 chars) | `openssl rand -hex 32` |
| `API_URL` | URL publique de l'API | `https://api.scool.xyz` |
| `DOMAIN` | Domaine principal | `scool.xyz` |
| `SSL_EMAIL` | Email pour Let's Encrypt | `admin@scool.xyz` |

---

## 8. Setup initial VM OVH

Commandes à exécuter **une seule fois** sur la VM après provisioning :

```bash
# 1. Installer Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 2. Installer Docker Compose plugin
sudo apt-get install docker-compose-plugin

# 3. Créer le répertoire projet
sudo mkdir -p /opt/scool/nginx/ssl
sudo chown -R $USER:$USER /opt/scool

# 4. Générer la clé SSH pour GitHub Actions
ssh-keygen -t ed25519 -C "github-actions-scool" -f ~/.ssh/github_actions
cat ~/.ssh/github_actions.pub >> ~/.ssh/authorized_keys
# Copier la clé PRIVÉE dans le secret OVH_SSH_KEY de GitHub :
cat ~/.ssh/github_actions
```

---

## 9. Nginx — Configuration reverse proxy

### `nginx/nginx.conf`
```nginx
events { worker_connections 1024; }

http {
  upstream web  { server web:3000; }
  upstream api  { server api:3001; }

  # Redirect HTTP → HTTPS
  server {
    listen 80;
    server_name _;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://$host$request_uri; }
  }

  # Web — Admin Next.js
  server {
    listen 443 ssl http2;
    server_name scool.xyz www.scool.xyz;

    ssl_certificate     /etc/nginx/ssl/live/scool.xyz/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/live/scool.xyz/privkey.pem;

    location / {
      proxy_pass http://web;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
  }

  # API — Fastify
  server {
    listen 443 ssl http2;
    server_name api.scool.xyz;

    ssl_certificate     /etc/nginx/ssl/live/scool.xyz/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/live/scool.xyz/privkey.pem;

    location / {
      proxy_pass http://api;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
  }
}
```

---

## 10. Variables d'environnement

### `apps/api/.env.example`
```env
DATABASE_URL=postgresql://scool:password@localhost:5432/scool_dev
JWT_SECRET=change_me_min_64_chars
NODE_ENV=development
PORT=3001
FCM_SERVER_KEY=your_firebase_key
```

### `apps/web/.env.example`
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NODE_ENV=development
```

---

## 11. Conventions de code

### Nommage
- **Fichiers** : `kebab-case.ts`
- **Composants React** : `PascalCase.tsx`
- **Variables/fonctions** : `camelCase`
- **Types/Interfaces** : `PascalCase` avec préfixe `T` pour les types (`TUser`, `THomework`)
- **Constantes** : `SCREAMING_SNAKE_CASE`

### Structure d'un endpoint Fastify
```typescript
// apps/api/src/routes/homeworks/index.ts
import { FastifyPluginAsync } from 'fastify'
import { withAuth } from '../../middlewares/auth'
import { withRole } from '../../middlewares/role'
import { createHomeworkSchema } from './schemas'

const homeworkRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/', {
    preHandler: [withAuth, withRole(['TEACHER'])],
    schema: createHomeworkSchema,
    handler: async (request, reply) => {
      const { schoolId } = request.user  // TOUJOURS depuis le JWT
      // ...
      return reply.code(201).send({ data: homework })
    }
  })
}

export default homeworkRoutes
```

### Structure d'un composant Next.js
```typescript
// apps/web/src/components/payments/PaymentTable.tsx
import { TPayment } from '@scool/shared'

interface Props {
  payments: TPayment[]
  onValidate: (id: string) => void
}

export function PaymentTable({ payments, onValidate }: Props) {
  // ...
}
```

---

## 12. Checklist par feature

Quand Claude implémente une nouvelle fonctionnalité, suivre cet ordre :

- [ ] Mise à jour du schéma Prisma si nécessaire + migration
- [ ] Types partagés dans `packages/shared/src/types`
- [ ] Endpoint API (route + schema Zod + handler)
- [ ] Test de l'endpoint (fichier `.http` ou `curl`)
- [ ] Composant/écran côté client (web ou mobile)
- [ ] Vérification isolation multi-tenant (`schoolId` present)
- [ ] Mise à jour de ce fichier CLAUDE.md si évolution structurelle

---

## 13. Commandes utiles

```bash
# Dev local complet
docker compose up -d postgres
yarn dev:api    # terminal 1
yarn dev:web    # terminal 2

# Prisma
yarn workspace @scool/api prisma migrate dev --name <nom>
yarn workspace @scool/api prisma studio

# Lancer un déploiement manuel (force push sur main)
git commit --allow-empty -m "chore: trigger deploy"
git push origin main

# Voir les logs prod depuis la VM
ssh user@OVH_IP "docker compose -f /opt/scool/docker-compose.prod.yml logs -f api"

# Reset base de données dev
docker compose down -v && docker compose up -d postgres
yarn workspace @scool/api prisma migrate reset
```

---

## 14. Roadmap MVP

### Phase 1 — Socle (semaines 1-2)
- [x] Monorepo initialisé, Docker Compose dev fonctionnel
- [x] Pipeline GitHub Actions opérationnel (lint → typecheck → build → deploy)
- [x] Schéma Prisma complet + premières migrations (schema.prisma ready)
- [x] Auth JWT : login, logout, rôles (RBAC via middleware `withAuth` + `withRole`)
- [x] CRUD classes, utilisateurs (admin routes)

### Phase 2 — Fonctionnel (semaines 3-4)
- [ ] Emploi du temps (CRUD admin, lecture parent/élève)
- [ ] Devoirs (saisie prof, lecture parent/élève)
- [ ] Examens + notes + calcul moyenne par trimestre
- [ ] Validation paiements par trimestre (admin)

### Phase 3 — Mobile (semaines 5-6)
- [ ] App Expo — navigation par rôle
- [ ] Écrans parent/élève : EDT, devoirs, notes
- [ ] Écran prof : saisie devoirs
- [ ] Push notifications FCM (nouveau devoir, examen à venir)

### Phase 4 — Multi-tenant & Production (semaine 7)
- [ ] Onboarding nouvelle école (super_admin)
- [ ] SSL via Certbot
- [ ] Monitoring basique (logs structurés, healthcheck endpoints)
- [ ] Documentation API (Swagger auto-généré par Fastify)

---

*Dernière mise à jour : initialisation projet*
*Maintenu par : Abdelfatteh + Claude Sonnet*

---

## 15. Journal de développement

### 2026-04-17 — Phase 1 : Scaffold complet (Claude Sonnet 4.6)

**Commit** : `1cebe7d` — `feat: initial monorepo scaffold`

#### Ce qui a été créé

| Fichier/Dossier | Description |
|---|---|
| `package.json` (root) | Monorepo npm workspaces |
| `tsconfig.base.json` | Config TypeScript partagée |
| `packages/shared/` | Types TS + schéma Prisma |
| `apps/api/` | Fastify + JWT + RBAC + routes |
| `apps/web/` | Next.js 14 + Tailwind + pages admin |
| `docker-compose.yml` | Stack dev (postgres + api + web) |
| `docker-compose.prod.yml` | Stack prod (+ nginx + certbot) |
| `nginx/nginx.conf` | Reverse proxy HTTPS |
| `.github/workflows/deploy.yml` | CI/CD complet |

#### Tests API (18/18 ✅)
- `GET /health` → 200
- `POST /auth/login` — validation, school not found, user not found
- `POST /auth/logout` — sans token → 401
- `GET /admin/classes` — sans token → 401 ; avec token → liste
- `POST /admin/classes` — création OK
- `GET /admin/payments` — filtre par trimestre
- `PATCH /admin/payments/:id/validate` — 404 si inexistant
- `GET /admin/students` — liste OK
- `GET /teacher/classes` — retourne ses classes
- `POST /teacher/homeworks` — 403 si pas sa classe ; 201 si OK
- `GET /teacher/classes` avec token admin → 403
- `GET /student/:id/schedule` — vide si pas de classe
- `GET /student/:id/average` — null si pas de notes ; calcul correct

#### Points techniques notables
- `bcrypt` remplacé par `bcryptjs` (Node 22 incompatibilité native)
- Next.js mis à jour en 14.2.30 (CVE sécurité sur 14.2.3)
- Jest `moduleDirectories` configuré pour résoudre les deps du monorepo
- Prisma injecté via `globalThis` pour éviter les instances multiples en dev

#### Prochaines étapes (Phase 2)
- `prisma migrate dev` (nécessite PostgreSQL running)
- Emploi du temps CRUD
- Devoirs + notes + calcul moyenne
- Validation paiements par trimestre