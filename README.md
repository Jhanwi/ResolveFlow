# 🎫 ResolveFlow

### Smart Support Ticket & SLA Management Platform

A full-stack platform connecting customers, support agents, and administrators through ticket management, SLA tracking, communication, and analytics.

\<p align="center">   \<a href="[https://resolve-flow.vercel.app/](https://resolve-flow.vercel.app/)">\<strong>🚀 Explore Live Application\</strong>\</a> \</p>

## 🎬 See ResolveFlow in Action

| Promotional Demo                                | Full Walkthrough                                       |
| ----------------------------------------------- | ------------------------------------------------------ |
| [▶ Watch Demo](demo/ResolveFlow_promo_demo.mp4) | [▶ Explore Workspaces](demo/ResolveFlow_walk_demo.mp4) |

## ✨ Key Features

| 👤 Customer        | 🎧 Agent          | 🛠️ Admin      |
| ------------------ | ----------------- | -------------- |
| Create tickets     | Manage tickets    | Assign tickets |
| Track status & SLA | Reply & add notes | Manage users   |
| Notifications      | Escalations       | SLA monitoring |
| Submit reviews     | Update priorities | Analytics      |

\<details> \<summary>\<strong>⏱️ Ticket Workflow & SLA Management\</strong>\</summary>

```text
Create → Assign → Respond → Monitor SLA
                    ↓
             Resolve → Review
```

Priority-based SLA tracking helps teams monitor deadlines and identify delayed tickets.

\</details>

\<details> \<summary>\<strong>📊 Analytics & Reporting\</strong>\</summary>

Powered by Python and Pandas:

- Ticket volume and trends
- Priority and category distribution
- Agent workload
- SLA performance
- Customer feedback

\</details>

\<details> \<summary>\<strong>🏗️ Architecture & Tech Stack\</strong>\</summary>

```text
React → Express REST API → JWT
              ↓
          PostgreSQL
              ↓
       Python / Pandas
```

- **Frontend:** React.js, JavaScript, Axios, Recharts
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **Security:** JWT, bcrypt, role-based authorization
- **Analytics:** Python, Pandas, Matplotlib
- **DevOps:** Docker, Docker Compose, Nginx

\</details>

## ⚡ Performance Highlights

| Metric                  |     Result |
| ----------------------- | ---------: |
| REST API endpoints      |     **35** |
| Faster ticket retrieval |  **37.2%** |
| Median API response     | **205 ms** |
| Requests tested         |  **1,000** |
| Concurrent connections  |     **50** |
| Success rate            |   **100%** |

\<sub>Results reflect the recorded benchmark environment.\</sub>

\<details> \<summary>\<strong>🔒 Security Features\</strong>\</summary>

- JWT authentication
- bcrypt password hashing
- Role-based authorization
- Protected API routes
- File validation
- Environment-based secrets

\</details>

\<details>
\<summary>\<strong>📁 Project Structure\</strong>\</summary>

```text
ResolveFlow/
├── client/
├── server/
├── analytics/
├── database/
├── demo/
└── docker-compose.yml
```

\</details>

## 🌐 Deployment

- **Frontend:** [Vercel](https://resolve-flow.vercel.app/)
- **Backend:** [Render](https://resolveflow-backend.onrender.com)

## 🚧 Future Enhancements

- [ ] AI-powered ticket classification
- [ ] Real-time notifications
- [ ] Automatic agent assignment
- [ ] Advanced search and filtering
- [ ] Expanded automated testing

---

### 👩‍💻 Developed by Jhanwi Kumari

*B.Tech — Computer Science & Engineering*
