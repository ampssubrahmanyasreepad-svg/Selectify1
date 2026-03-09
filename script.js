class ResumeApp {
    constructor() {
        this.storage = {
            resumes: "resumes",
            companyCredentials: "companyCredentials",
            theme: "selectifyTheme",
            session: "selectifySession"
        };

        this.state = {
            resumes: [],
            role: null,
            lastResults: []
        };

        window.addEventListener("load", () => this.init());
    }

    init() {
        this.state.resumes = this.readStorage(this.storage.resumes, []);
        this.applyStoredTheme();
        this.restoreSession();
        this.updateAuthHint();
        this.updateDashboard();
        this.renderRecentUploads();
    }

    readStorage(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    writeStorage(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    showSection(id) {
        document.querySelectorAll(".section").forEach(section => section.classList.remove("active"));
        const target = document.getElementById(id);
        if (target) {
            target.classList.add("active");
            this.highlightNav(id);
        }
    }

    highlightNav(sectionId) {
        document.querySelectorAll(".nav-links li[data-section]").forEach(item => {
            item.classList.toggle("active", item.dataset.section === sectionId);
        });
    }

    setRole(role) {
        this.state.role = role;

        const navbar = document.getElementById("navbar");
        const roleBadge = document.getElementById("roleBadge");
        const isCompany = role === "company";

        navbar.style.display = role ? "flex" : "none";
        roleBadge.innerText = role ? role[0].toUpperCase() + role.slice(1) : "Guest";

        document.querySelectorAll(".company-only").forEach(el => {
            el.style.display = isCompany ? "" : "none";
        });

        document.getElementById("analyzeNav").style.display = isCompany ? "" : "none";
        document.getElementById("resultNav").style.display = isCompany ? "" : "none";

        if (role) {
            this.writeStorage(this.storage.session, { role });
        } else {
            localStorage.removeItem(this.storage.session);
        }
    }

    loginUser() {
        this.setRole("user");
        this.showSection("dashboard");
        this.showToast("User session started.", "success");
        this.updateDashboard();
    }

    showCompanyLogin() {
        this.updateAuthHint();
        this.showSection("company-login");
    }

    getCompanyCredentials() {
        return this.readStorage(this.storage.companyCredentials, null);
    }

    updateAuthHint(message = "", type = "info") {
        const hint = document.getElementById("authHint");
        if (!hint) return;

        if (message) {
            hint.innerText = message;
            hint.style.color = type === "error" ? "var(--danger)" : type === "success" ? "var(--success)" : "var(--muted)";
            return;
        }

        const creds = this.getCompanyCredentials();
        hint.innerText = creds
            ? "Stored credentials detected. Sign in to continue."
            : "No credentials found. Create company credentials to continue.";
        hint.style.color = "var(--muted)";
    }

    registerCompany() {
        const username = document.getElementById("companyUsername").value.trim();
        const password = document.getElementById("companyPassword").value;

        if (!username || !password) {
            this.updateAuthHint("Username and password are required.", "error");
            return;
        }

        if (password.length < 6) {
            this.updateAuthHint("Password must be at least 6 characters.", "error");
            return;
        }

        this.writeStorage(this.storage.companyCredentials, { username, password });
        this.updateAuthHint("Credentials saved successfully.", "success");
        this.showToast("Company credentials updated.", "success");
    }

    authenticateCompany() {
        const username = document.getElementById("companyUsername").value.trim();
        const password = document.getElementById("companyPassword").value;
        const credentials = this.getCompanyCredentials();

        if (!credentials) {
            this.updateAuthHint("No credentials found. Create them first.", "error");
            return;
        }

        if (credentials.username !== username || credentials.password !== password) {
            this.updateAuthHint("Invalid username or password.", "error");
            this.showToast("Authentication failed.", "error");
            return;
        }

        this.updateAuthHint("Authentication successful.", "success");
        this.setRole("company");
        this.showSection("dashboard");
        this.showToast("Welcome to Company Console.", "success");
        this.updateDashboard();
    }

    restoreSession() {
        const session = this.readStorage(this.storage.session, null);
        if (!session || !session.role) return;

        if (session.role === "company") {
            this.setRole("company");
        } else {
            this.setRole("user");
        }

        this.showSection("dashboard");
    }

    logout() {
        this.setRole(null);
        this.showSection("login");
        this.showToast("Logged out.", "info");
    }

    addResume() {
        if (this.state.role !== "user") {
            this.showToast("Only users can upload resumes.", "error");
            return;
        }

        const name = document.getElementById("name").value.trim();
        const skills = Number(document.getElementById("skills").value);
        const exp = Number(document.getElementById("exp").value);
        const resumeUrl = document.getElementById("resumeUrl").value.trim();

        if (!name) {
            this.showToast("Candidate name is required.", "error");
            return;
        }

        if (!Number.isFinite(skills) || skills < 0 || !Number.isFinite(exp) || exp < 0) {
            this.showToast("Skills and experience must be valid positive numbers.", "error");
            return;
        }

        if (!resumeUrl || !resumeUrl.startsWith("https://drive.google.com")) {
            this.showToast("Please provide a valid Google Drive resume link.", "error");
            return;
        }

        const resume = {
            id: Date.now(),
            name,
            skills,
            exp,
            resumeUrl,
            createdAt: new Date().toISOString()
        };

        this.state.resumes.unshift(resume);
        this.writeStorage(this.storage.resumes, this.state.resumes);
        this.updateDashboard();
        this.renderRecentUploads();

        document.getElementById("name").value = "";
        document.getElementById("skills").value = "";
        document.getElementById("exp").value = "";
        document.getElementById("resumeUrl").value = "";

        this.showToast("Resume uploaded successfully.", "success");
    }

    analyze() {
        if (this.state.role !== "company") {
            this.showToast("Only company accounts can run analysis.", "error");
            return;
        }

        const reqSkills = Number(document.getElementById("reqSkills").value);
        const minExp = Number(document.getElementById("minExp").value);

        if (!Number.isFinite(reqSkills) || reqSkills <= 0 || !Number.isFinite(minExp) || minExp < 0) {
            this.showToast("Enter valid requirement values.", "error");
            return;
        }

        if (!this.state.resumes.length) {
            this.showToast("No resumes available for analysis.", "info");
            this.showSection("result");
            this.renderResults([]);
            return;
        }

        const results = this.state.resumes.map(resume => {
            const match = Math.min(Math.round((resume.skills / reqSkills) * 100), 100);
            const score = match + resume.exp * 5;
            const shortlisted = resume.skills >= reqSkills && resume.exp >= minExp;
            return {
                ...resume,
                match,
                score,
                status: shortlisted ? "Shortlisted" : "Rejected"
            };
        }).sort((a, b) => b.score - a.score);

        this.state.lastResults = results;
        this.renderResults(results);
        this.updateDashboard(results);
        this.showSection("result");
        this.showToast("Analysis completed.", "success");
    }

    renderResults(results) {
        const container = document.getElementById("resultsContainer");
        container.innerHTML = "";

        if (!results.length) {
            container.innerHTML = `<div class="empty-state">No analysis data yet. Run analysis from the Analyze section.</div>`;
            document.getElementById("resultSummary").innerText = "";
            this.renderTopCandidates([]);
            return;
        }

        results.forEach(item => {
            const card = document.createElement("article");
            card.className = "card result-card";
            const resumeAction = this.state.role === "company" && item.resumeUrl
                ? `<a href="${this.escapeHtml(item.resumeUrl)}" target="_blank" rel="noopener noreferrer" class="resume-link">View Resume</a>`
                : "";

            card.innerHTML = `
                <h3>${this.escapeHtml(item.name)}</h3>
                <p class="result-meta">Skills: ${item.skills} | Experience: ${item.exp} years</p>
                <p class="result-meta">Match: ${item.match}% | Score: ${item.score}</p>
                <div class="progress"><div class="progress-bar" style="width:${item.match}%"></div></div>
                <span class="badge ${item.status.toLowerCase()}">${item.status}</span>
                ${resumeAction}
            `;

            container.appendChild(card);
        });

        const shortlisted = results.filter(item => item.status === "Shortlisted").length;
        document.getElementById("resultSummary").innerText = `${results.length} candidates evaluated | ${shortlisted} shortlisted`;
        this.renderTopCandidates(results);
    }

    renderTopCandidates(results = this.state.lastResults) {
        const topContainer = document.getElementById("topCandidates");
        if (!topContainer) return;

        topContainer.innerHTML = "";

        const top = results.slice(0, 5);
        if (!top.length) {
            topContainer.innerHTML = `<div class="empty-state">Run analysis to view top candidates.</div>`;
            return;
        }

        top.forEach((candidate, index) => {
            const item = document.createElement("div");
            item.className = "top-item";
            item.innerHTML = `<span>#${index + 1} ${this.escapeHtml(candidate.name)}</span><span>${candidate.score}</span>`;
            topContainer.appendChild(item);
        });
    }

    renderRecentUploads() {
        const body = document.getElementById("recentUploads");
        body.innerHTML = "";

        if (!this.state.resumes.length) {
            body.innerHTML = `<tr><td colspan="4" class="empty-state">No resumes uploaded yet.</td></tr>`;
            return;
        }

        this.state.resumes.slice(0, 8).forEach(item => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${this.escapeHtml(item.name)}</td>
                <td>${item.skills}</td>
                <td>${item.exp} years</td>
                <td>${new Date(item.createdAt).toLocaleDateString()}</td>
            `;
            body.appendChild(tr);
        });
    }

    updateDashboard(results = this.state.lastResults) {
        const total = this.state.resumes.length;
        document.getElementById("totalResumes").innerText = total;

        if (!results || !results.length) {
            this.setPipeline(0, 0);
            document.getElementById("shortlistedCount").innerText = 0;
            document.getElementById("rejectedCount").innerText = 0;
            document.getElementById("shortlistRate").innerText = "0%";
            this.renderTopCandidates([]);
            return;
        }

        const shortlisted = results.filter(item => item.status === "Shortlisted").length;
        const rejected = results.length - shortlisted;
        const shortlistRate = Math.round((shortlisted / results.length) * 100);

        document.getElementById("shortlistedCount").innerText = shortlisted;
        document.getElementById("rejectedCount").innerText = rejected;
        document.getElementById("shortlistRate").innerText = `${shortlistRate}%`;

        this.setPipeline(shortlisted, rejected, results.length);
    }

    setPipeline(shortlisted, rejected, total = 1) {
        const safeTotal = total || 1;
        const shortlistedPct = Math.round((shortlisted / safeTotal) * 100);
        const rejectedPct = Math.round((rejected / safeTotal) * 100);

        document.getElementById("pipelineShortlisted").innerText = `${shortlistedPct}%`;
        document.getElementById("pipelineRejected").innerText = `${rejectedPct}%`;
        document.getElementById("shortlistedBar").style.width = `${shortlistedPct}%`;
        document.getElementById("rejectedBar").style.width = `${rejectedPct}%`;
    }

    searchCandidate() {
        const search = document.getElementById("searchInput").value.toLowerCase();
        document.querySelectorAll("#resultsContainer .result-card").forEach(card => {
            card.style.display = card.innerText.toLowerCase().includes(search) ? "" : "none";
        });
    }

    sortResults(type) {
        if (!this.state.lastResults.length) return;

        const sorted = [...this.state.lastResults];
        if (type === "skills") sorted.sort((a, b) => b.skills - a.skills);
        if (type === "exp") sorted.sort((a, b) => b.exp - a.exp);
        if (type === "score") sorted.sort((a, b) => b.score - a.score);

        this.state.lastResults = sorted;
        this.renderResults(sorted);
    }

    clearData() {
        if (this.state.role !== "company") {
            this.showToast("Only company accounts can clear data.", "error");
            return;
        }

        const confirmed = confirm("Delete all resumes and analysis data?");
        if (!confirmed) return;

        this.state.resumes = [];
        this.state.lastResults = [];
        localStorage.removeItem(this.storage.resumes);

        this.updateDashboard([]);
        this.renderRecentUploads();
        this.renderResults([]);
        this.showToast("All data cleared.", "success");
    }

    toggleTheme() {
        document.body.classList.toggle("dark");
        const mode = document.body.classList.contains("dark") ? "dark" : "light";
        localStorage.setItem(this.storage.theme, mode);
    }

    applyStoredTheme() {
        const mode = localStorage.getItem(this.storage.theme);
        if (mode === "dark") document.body.classList.add("dark");
    }

    showToast(message, type = "info") {
        const container = document.getElementById("toastContainer");
        const toast = document.createElement("div");
        toast.className = `toast ${type}`;
        toast.innerText = message;
        container.appendChild(toast);

        setTimeout(() => toast.remove(), 2500);
    }

    escapeHtml(value) {
        return String(value)
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#39;");
    }
}

const app = new ResumeApp();
