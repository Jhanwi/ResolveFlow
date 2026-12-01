# 🎫 ResolveFlow

### SLA Tracking Engine

A full-stack platform connecting customers, support agents, and administrators through ticket management, SLA tracking, communication, and analytics.

<p align="center"> <a href="[https://resolve-flow.vercel.app/](https://resolve-flow.vercel.app/)"><strong>🚀 Explore Live Application </strong> </a> </p>

---

## 🎬 Project Demo

|                 Promotional Demo                |                Full Product Walkthrough                |
| :---------------------------------------------: | :----------------------------------------------------: |
| [▶ Watch Demo](demo/ResolveFlow_promo_demo.mp4) | [▶ Explore Workspaces](demo/ResolveFlow_walk_demo.mp4) |

---

## ✨ Key Features

| 👤 Customer           | 🎧 Agent                | 🛠️ Admin      |
| :-------------------- | :---------------------- | :------------- |
| Create tickets        | Manage assigned tickets | Assign tickets |
| Track status & SLA    | Reply & add notes       | Manage users   |
| Receive notifications | Escalate tickets        | Monitor SLA    |
| Submit reviews        | Update priorities       | View analytics |

<details> \<summary>\<strong>⏱️ Ticket Workflow & SLA Management\</strong>\</summary>

```text
Create Ticket
     ↓
Assign Agent
     ↓
Agent Response
     ↓
SLA Monitoring
     ↓
Resolve Ticket
     ↓
Customer Review
```

Priority-based SLA tracking helps teams monitor deadlines and identify delayed tickets.

</details>

<details> \<summary>\<strong>📊 Analytics & Reporting\</strong>\</summary>

Powered by Python and Pandas:

- Ticket volume and daily trends
- Priority and category distribution
- Agent workload
- SLA performance
- Customer feedback

</details>

---

## 🏗️ Architecture & Technology

```text
React Frontend
      ↓
Express REST API
      ↓
JWT Authentication
      ↓
Role-Based Authorization
      ↓
PostgreSQL
      ↓
Python / Pandas Analytics
```

<details> <summary><strong>🛠️ Technology Stack</strong></summary>

| Layer          | Technologies                          |
| :------------- | :------------------------------------ |
| Frontend       | React.js, JavaScript, Axios, Recharts |
| Backend        | Node.js, Express.js                   |
| Database       | PostgreSQL                            |
| Authentication | JWT, bcrypt                           |
| Analytics      | Python, Pandas, Matplotlib            |
| DevOps         | Docker, Docker Compose, Nginx         |

</details>

<details>
<summary><strong>🔒 Security Features</strong></summary>

- JWT authentication
- bcrypt password hashing
- Role-based authorization
- Protected API routes
- File type and size validation
- Environment-based secrets

</details>

---

## ⚡ Performance Highlights

| Metric                       |     Result |
| :--------------------------- | ---------: |
| REST API endpoints           |     **35** |
| Ticket retrieval improvement |  **37.2%** |
| Median API response          | **205 ms** |
| Requests tested              |  **1,000** |
| Concurrent connections       |     **50** |
| Request success rate         |   **100%** |

<sub>Results reflect the recorded benchmark environment.</sub>

---

## 📁 Project Structure

<details><summary><strong>View Directory Structure</strong></summary>

```text
ResolveFlow/
├── client/       # React frontend
├── server/       # Express backend
├── analytics/    # Python analytics
├── database/     # Schema and migrations
├── demo/         # Project demo videos
└── docker-compose.yml
```

</details>

---

## 🌐 Live Deployment

| Component | Platform                                           |
| :-------- | :------------------------------------------------- |
| Frontend  | [Vercel](https://resolve-flow.vercel.app/)         |
| Backend   | [Render](https://resolveflow-backend.onrender.com) |

---

## 🚧 Future Enhancements

- [ ] AI-powered ticket classification
- [ ] Real-time notifications
- [ ] Automatic agent assignment
- [ ] Advanced ticket search
- [ ] Expanded automated testing

---

## 👩‍💻 Developed By

**Jhanwi Kumari**

B.Tech — Computer Science & Engineering
