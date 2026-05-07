let currentCandidateId = null;

function showDashboard(sectionId) {
    // Hide all sections first
    document.querySelectorAll('.dashboard-section').forEach(s => s.style.display = 'none');

    // Show target section
    const target = document.getElementById(sectionId);
    if (target) {
        target.style.display = 'block';
        target.scrollIntoView({ behavior: 'smooth' });
    }

    if (sectionId === 'talent-insights-section') {
        initTalentHeatmap();
    }
}

function switchTab(tab) {
    const candidateTab = document.getElementById('tab-candidate');
    const recruiterTab = document.getElementById('tab-recruiter');
    const candidateView = document.getElementById('candidate-view');
    const recruiterView = document.getElementById('recruiter-view');

    if (tab === 'candidate') {
        candidateTab.classList.add('active');
        recruiterTab.classList.remove('active');
        candidateView.style.display = 'block';
        recruiterView.style.display = 'none';
        document.getElementById('ranking-results').style.display = 'none';
    } else {
        recruiterTab.classList.add('active');
        candidateTab.classList.remove('active');
        recruiterView.style.display = 'block';
        candidateView.style.display = 'none';
        switchHubSection('jobs'); // Default to jobs section
        loadRecruiterJobs();
    }
}

// File Upload Handling
const resumeInput = document.getElementById('resume-input');
const fileInfo = document.getElementById('file-info');
const filenameDisplay = document.getElementById('filename-display');
const dropZone = document.getElementById('drop-zone');

resumeInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        showFileInfo(e.target.files[0].name);
    }
});

function showFileInfo(name) {
    filenameDisplay.textContent = `Selected: ${name}`;
    fileInfo.style.display = 'block';
    dropZone.style.display = 'none';
    document.querySelector('#file-info .btn-primary').classList.add('pulse');
}

async function processResume() {
    const file = resumeInput.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('resume', file);
    formData.append('name', 'Bhargavi '); // Default name for demo
    if (currentCandidateId) {
        formData.append('candidate_id', currentCandidateId);
    }

    document.getElementById('loading').style.display = 'block';
    document.getElementById('candidate-dashboard').style.display = 'none';

    try {
        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });
        const data = await response.json();
        if (data.error) {
            alert(`Error: ${data.error}`);
            return;
        }
        currentCandidateId = data.candidate_id;
        renderResults(data);
        renderHistory(data.resumes);
        loadCareerTrajectory();
        // Show the dashboard after results populate
        document.getElementById('candidate-dashboard').style.display = 'block';
        // Auto-run the AI Resume Analyzer immediately
        setTimeout(() => runResumeDiagnosis(), 600);
    } catch (error) {
        console.error('Error:', error);
        alert('Failed to analyze resume. Make sure the server is running.');
    } finally {
        document.getElementById('loading').style.display = 'none';
    }
}

function renderResults(data) {
    const resultsSection = document.getElementById('candidate-results');
    const skillsList = document.getElementById('extracted-skills');
    const recommendationsGrid = document.getElementById('recommendations-grid');

    resultsSection.style.display = 'block';
    skillsList.innerHTML = '';
    recommendationsGrid.innerHTML = '';

    // Version Management
    if (!activeResumeId && data.resumes && data.resumes.length > 0) {
        activeResumeId = data.resumes[data.resumes.length - 1].id;
    }
    renderResumeVersions(data);

    const activeResume = data.resumes.find(r => r.id === activeResumeId) || data.resumes[data.resumes.length - 1];
    const skillsToRender = activeResume ? activeResume.skills : [];

    // Render Skills
    skillsToRender.forEach(skill => {
        const tag = document.createElement('span');
        tag.className = 'skill-tag';
        tag.textContent = skill;
        skillsList.appendChild(tag);
    });

    // Update Market Insights
    updateMarketInsights(data);

    // Render Recommendations
    if (data.recommendations.length === 0) {
        recommendationsGrid.innerHTML = '<div class="glass-card" style="grid-column: 1/-1; text-align: center; padding: 3rem; color: var(--text-secondary);">No job recommendations found yet. Try posting more jobs!</div>';
    } else {
        data.recommendations.forEach(rec => {
            const card = document.createElement('div');
            card.className = 'glass-card job-card fade-in';

            const scoreClass = rec.score > 70 ? 'match-high' : (rec.score > 40 ? 'match-mid' : 'match-low');

            card.innerHTML = `
                <div class="match-badge ${scoreClass}">${rec.score}% AI Match</div>
                <div class="salary-badge">
                    <i class="fas fa-indian-rupee-sign"></i> ${rec.salary_range}
                    ${rec.salary_trend === 'up' ? '<i class="fas fa-arrow-trend-up" style="color: #4ade80; font-size: 0.6rem;"></i>' : ''}
                </div>
                <div class="culture-badge" title="Glassdoor Sentiment: ${rec.glassdoor_sentiment}/5">
                    <i class="fas fa-heart"></i> ${rec.culture_score}% Culture Fit (${rec.culture_trait})
                </div>
                <h3>${rec.title}</h3>
                <p style="color: var(--primary); font-weight: 600; margin-bottom: 0.5rem;">${rec.company}</p>
                
                <div class="progress-container" style="margin: 1rem 0;">
                    <div class="progress-bar" style="width: ${rec.score}%"></div>
                </div>

                <div style="margin-top: 1rem;">
                    <p style="font-size: 0.9rem; font-weight: 600; margin-bottom: 0.5rem;">Skill Gap Analysis:</p>
                    <div class="skills-list">
                        ${rec.gap.missing_skills.map(skill => `<span class="skill-tag missing" title="Missing Skill">${skill}</span>`).join('')}
                        ${rec.gap.missing_skills.length === 0 ? '<span style="color: #4ade80; font-size: 0.8rem; display: flex; align-items: center; gap: 0.3rem;"><i class="fas fa-check-circle"></i> Perfect Skill Match!</span>' : ''}
                    </div>
                </div>
                
                <button class="btn btn-primary" id="apply-btn-${rec.job_id}" style="width: 100%; margin-top: 1.5rem;" onclick="applyForJob(${rec.job_id}, '${rec.title}')">Apply Now</button>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin-top: 0.5rem;">
                    <button class="btn" style="background: rgba(99, 102, 241, 0.05); color: var(--primary); font-size: 0.8rem;" 
                            onclick="loadLearningRoadmap(${rec.job_id})">Learning Path</button>
                    <button class="btn" style="background: rgba(168, 85, 247, 0.05); color: #a855f7; border: 1px solid rgba(168, 85, 247, 0.2); font-size: 0.8rem;" 
                            onclick="optimizeForJob(${rec.job_id})">
                        <i class="fas fa-magic"></i> Optimize
                    </button>
                </div>
            `;
            recommendationsGrid.appendChild(card);
        });
    }
}

async function updateMarketInsights(data) {
    const section = document.getElementById('market-insights-section');
    const salaryStat = document.getElementById('avg-salary-stat');
    const trendLabel = document.getElementById('salary-trend-label');
    const hotSkillStat = document.getElementById('hot-skill-stat');

    if (!section) return;
    section.style.display = 'block';

    // Calculate average from recommendations
    if (data.recommendations.length > 0) {
        let total = 0;
        let count = 0;
        let trendUp = false;

        data.recommendations.forEach(r => {
            // Parse LPA (e.g., ₹18.5L - ₹20.2L)
            const valStr = r.salary_range.split('-')[1] || "₹10.0L";
            const val = parseFloat(valStr.replace(/[₹L,]/g, '').trim());
            total += val;
            count++;
            if (r.salary_trend === 'up') trendUp = true;
        });

        const avg = (total / count).toFixed(1);
        salaryStat.textContent = `₹${avg}L`;
        trendLabel.style.display = trendUp ? 'block' : 'none';

        // Find hot skill (from latest resume)
        const latest = data.resumes[data.resumes.length - 1];
        const hotSkills = ["prompt engineering", "aws", "kubernetes", "python", "ai", "machine learning"];
        const found = latest.skills.find(s => hotSkills.includes(s.toLowerCase()));
        hotSkillStat.textContent = (found || "GenAI").toUpperCase();
    }
}

// ─── Resume Doctor ───────────────────────────────────────────────────────────

async function runResumeDiagnosis() {
    if (!currentCandidateId) {
        alert('Please upload and analyze a resume first.');
        return;
    }
    const loading = document.getElementById('doctor-loading');
    const results = document.getElementById('doctor-results');
    const placeholder = document.getElementById('doctor-placeholder');
    const btn = document.getElementById('diagnose-btn');

    placeholder.style.display = 'none';
    results.style.display = 'none';
    loading.style.display = 'block';
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Diagnosing…';

    try {
        const r = await fetch(`/api/resume/diagnose?candidate_id=${currentCandidateId}`);
        const d = await r.json();
        if (d.error) { alert(d.error); return; }
        renderDiagnosis(d);
        loading.style.display = 'none';
        results.style.display = 'block';
    } catch (e) {
        console.error(e);
        alert('Diagnosis failed. Make sure a resume is uploaded.');
    } finally {
        loading.style.display = 'none';
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-microscope"></i> Re-Diagnose';
    }
}

function renderDiagnosis(d) {
    // ATS Score ring animation
    const ring = document.getElementById('ats-score-ring');
    const scoreVal = document.getElementById('ats-score-value');
    const scoreLabel = document.getElementById('ats-score-label');
    const scoreSub = document.getElementById('ats-score-sub');
    const circumference = 239;
    const offset = circumference - (d.ats_score / 100) * circumference;
    const scoreColor = d.ats_score >= 75 ? '#4ade80' : (d.ats_score >= 50 ? '#facc15' : '#ef4444');

    setTimeout(() => { ring.style.strokeDashoffset = offset; ring.style.stroke = scoreColor; }, 100);
    scoreVal.textContent = d.ats_score;
    scoreVal.style.color = scoreColor;

    const label = d.ats_score >= 80 ? 'ATS Ready ✓' : (d.ats_score >= 60 ? 'Needs Improvement' : 'High Risk — Fix Issues');
    scoreLabel.textContent = label;
    scoreLabel.style.color = scoreColor;
    scoreSub.textContent = `${d.total_issues} issue${d.total_issues !== 1 ? 's' : ''} found across ${d.word_count} words`;

    // Timestamp
    const lastRun = document.getElementById('analyzer-last-run');
    if (lastRun) {
        const now = new Date();
        lastRun.textContent = `Last scan: ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }

    // Stats
    document.getElementById('stat-words').textContent = d.word_count;
    document.getElementById('stat-readability').textContent = d.readability;
    document.getElementById('stat-issues').textContent = d.total_issues;
    document.getElementById('stat-readability').style.color = d.readability === 'Excellent' ? '#4ade80' : (d.readability === 'Good' ? '#facc15' : '#f87171');
    document.getElementById('stat-issues').style.color = d.total_issues === 0 ? '#4ade80' : (d.total_issues <= 3 ? '#facc15' : '#f87171');

    // Before/after examples per issue type
    const BEFORE_AFTER = {
        weak_verbs: { before: '"Was responsible for building the API."', after: '"Engineered a REST API that reduced latency by 35%."' },
        no_metrics: { before: '"Managed the team and worked on projects."', after: '"Led a team of 6 and delivered 4 projects on time."' },
        filler_phrases: { before: '"Self-starter and team player who is results-oriented."', after: 'Remove — replace with a specific accomplishment.' },
        no_summary: { before: '(no summary section)', after: '"Senior Python engineer with 5yr in cloud-native SaaS. Reduced infra cost 40% at XYZ Corp."' },
        passive_voice: { before: '"The dashboard was built by me."', after: '"Built and shipped the analytics dashboard in 3 weeks."' },
        no_links: { before: '(contact section shows only name)', after: 'Add: linkedin.com/in/yourname | github.com/yourname' },
    };

    // Helper to build enhanced issue card with optional before/after
    const issueCard = (item, color, iconClass, bgColor) => {
        const ba = BEFORE_AFTER[item.id];
        const beforeAfterHtml = ba ? `
            <div style="margin-top: 0.6rem; display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem;">
                <div style="background: rgba(239,68,68,0.07); border-radius: 5px; padding: 0.4rem 0.6rem;">
                    <div style="font-size: 0.6rem; color: #f87171; margin-bottom: 0.2rem; font-weight: 700;">BEFORE</div>
                    <div style="font-size: 0.67rem; color: var(--text-secondary); font-style: italic;">${ba.before}</div>
                </div>
                <div style="background: rgba(74,222,128,0.07); border-radius: 5px; padding: 0.4rem 0.6rem;">
                    <div style="font-size: 0.6rem; color: #4ade80; margin-bottom: 0.2rem; font-weight: 700;">AFTER</div>
                    <div style="font-size: 0.67rem; color: var(--text-secondary); font-style: italic;">${ba.after}</div>
                </div>
            </div>` : '';
        return `
        <div style="padding: 0.9rem 1rem; border-left: 3px solid ${color}; background: ${bgColor}; border-radius: 0 8px 8px 0;">
            <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom: 0.3rem;">
                <i class="${iconClass}" style="color:${color}; font-size: 0.75rem;"></i>
                <span style="font-size:0.82rem; font-weight:700; color:${color};">${item.title}</span>
            </div>
            <p style="font-size:0.75rem; color:var(--text-secondary); margin-bottom:0.4rem;">${item.detail}</p>
            ${item.fix ? `<div style="font-size:0.72rem; background:rgba(255,255,255,0.04); padding:0.4rem 0.6rem; border-radius:5px; color:#a5b4fc; margin-bottom: 0.4rem;"><i class="fas fa-arrow-right" style="font-size:0.6rem;"></i> ${item.fix}</div>` : ''}
            ${beforeAfterHtml}
        </div>`;
    };

    const strengthCard = (item) => `
        <div style="padding: 0.9rem 1rem; border-left: 3px solid #4ade80; background: rgba(74,222,128,0.05); border-radius: 0 8px 8px 0;">
            <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom: 0.3rem;">
                <i class="fas fa-check-circle" style="color:#4ade80; font-size: 0.75rem;"></i>
                <span style="font-size:0.82rem; font-weight:700; color:#4ade80;">${item.title}</span>
            </div>
            <p style="font-size:0.75rem; color:var(--text-secondary);">${item.detail}</p>
        </div>`;

    // Render each section
    const critList = document.getElementById('critical-issues-list');
    const warnList = document.getElementById('warning-issues-list');
    const suggList = document.getElementById('suggestion-list');
    const strList = document.getElementById('strength-list');

    document.getElementById('critical-count').textContent = d.critical.length;
    document.getElementById('warning-count').textContent = d.warnings.length;
    document.getElementById('suggestion-count').textContent = d.suggestions.length;
    document.getElementById('strength-count').textContent = d.strengths.length;

    critList.innerHTML = d.critical.length
        ? d.critical.map(i => issueCard(i, '#ef4444', 'fas fa-times-circle', 'rgba(239,68,68,0.07)')).join('')
        : '<p style="font-size:0.8rem; color:#4ade80; padding: 0.5rem;"><i class="fas fa-check-circle"></i> No critical issues found!</p>';

    warnList.innerHTML = d.warnings.length
        ? d.warnings.map(i => issueCard(i, '#facc15', 'fas fa-exclamation-triangle', 'rgba(250,204,21,0.05)')).join('')
        : '<p style="font-size:0.8rem; color:#4ade80; padding: 0.5rem;"><i class="fas fa-check-circle"></i> No warnings!</p>';

    suggList.innerHTML = d.suggestions.length
        ? d.suggestions.map(i => issueCard(i, 'var(--primary)', 'fas fa-lightbulb', 'rgba(99,102,241,0.05)')).join('')
        : '<p style="font-size:0.8rem; color:var(--text-secondary); padding: 0.5rem;">No improvement tips right now.</p>';

    strList.innerHTML = d.strengths.length
        ? d.strengths.map(i => strengthCard(i)).join('')
        : '<p style="font-size:0.8rem; color:var(--text-secondary); padding: 0.5rem;">Upload a more detailed resume to see strengths.</p>';
}

// ─────────────────────────────────────────────────────────────────────────────


async function loadInterviewPrep(jobId) {
    if (!currentCandidateId) return;

    try {
        const response = await fetch(`/api/interview-prep/${currentCandidateId}/${jobId}`);
        const data = await response.json();

        const section = document.getElementById('interview-prep-section');
        const questionsList = document.getElementById('prep-questions-list');
        const tipsList = document.getElementById('prep-tips-list');

        document.getElementById('prep-job-title').textContent = `Preparing for ${data.job_title} at ${data.company}`;

        questionsList.innerHTML = data.questions.map((q, i) => `
            <div class="glass-card" style="background: rgba(255,255,255,0.03); border: none; padding: 1rem;">
                <p style="font-size: 0.7rem; color: var(--primary); margin-bottom: 0.5rem;">Question ${i + 1}</p>
                <p style="font-weight: 500;">${q}</p>
            </div>
        `).join('');

        tipsList.innerHTML = data.tips.map(t => `<li>${t}</li>`).join('');

        section.style.display = 'block';
        section.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('Error loading prep:', error);
    }
}

async function loadLearningRoadmap(jobId) {
    if (!currentCandidateId) {
        alert('Please upload your resume first!');
        return;
    }

    try {
        const response = await fetch(`/api/learning-roadmap/${currentCandidateId}/${jobId}`);
        const data = await response.json();

        const section = document.getElementById('learning-roadmap-section');
        const grid = document.getElementById('learning-grid');

        section.style.display = 'block';
        section.scrollIntoView({ behavior: 'smooth' });
        grid.innerHTML = '';

        if (data.roadmap.length === 0) {
            grid.innerHTML = '<div class="glass-card" style="grid-column: 1/-1; text-align: center; padding: 3rem;">You already have all the required skills for this role! 🎉</div>';
            return;
        }

        data.roadmap.forEach((item, index) => {
            const card = document.createElement('div');
            card.className = 'glass-card learning-card fade-in';
            card.style.animationDelay = `${index * 0.1}s`;
            card.innerHTML = `
                <div class="week-badge">Week ${item.week}</div>
                <h4 style="margin-top: 1rem;">Master ${item.skill}</h4>
                <p style="color: var(--text-secondary); font-size: 0.8rem; margin: 0.5rem 0;">${item.course}</p>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 1.5rem;">
                    <span style="font-size: 0.7rem; color: var(--primary); font-weight: 600;">${item.platform}</span>
                    <a href="${item.url}" target="_blank" class="btn" style="padding: 0.3rem 0.7rem; font-size: 0.7rem; background: var(--primary); color: white;">Start Learning</a>
                </div>
                <div style="font-size: 0.6rem; color: var(--text-secondary); margin-top: 0.8rem;">Estimated effort: ${item.effort}</div>
            `;
            grid.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading roadmap:', error);
    }
}

async function applyForJob(jobId, jobTitle) {
    if (!currentCandidateId) {
        alert('Please upload your resume first!');
        return;
    }

    const btn = document.getElementById(`apply-btn-${jobId}`);
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Applying...';
    btn.disabled = true;

    try {
        const response = await fetch('/api/apply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                candidate_id: currentCandidateId,
                job_id: jobId
            })
        });

        if (response.ok) {
            btn.innerHTML = '<i class="fas fa-check"></i> Applied';
            btn.style.background = '#4ade80';
            loadUserApplications();
            loadCareerTrajectory(); // Refresh trajectory as it might change with more apps
        } else {
            btn.innerHTML = originalText;
            btn.disabled = false;
            alert('Failed to apply. Please try again.');
        }
    } catch (error) {
        console.error('Error applying:', error);
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

async function loadUserApplications() {
    if (!currentCandidateId) return;

    try {
        const response = await fetch(`/api/user/applications/${currentCandidateId}`);
        const appliedJobs = await response.json();
        const appliedSection = document.getElementById('applied-section');
        const appsGrid = document.getElementById('applications-grid');

        if (appliedJobs.length > 0) {
            document.getElementById('candidate-dashboard').style.display = 'block';
            document.getElementById('stat-apps').textContent = appliedJobs.length;
            document.getElementById('stat-interviews').textContent = appliedJobs.filter(j => j.status === 'Interview Scheduled').length;

            appliedSection.style.display = 'block';
            appsGrid.innerHTML = '';

            appliedJobs.forEach(job => {
                const card = document.createElement('div');
                card.className = 'glass-card job-card fade-in';
                const statusColor = job.has_interview ? '#4ade80' : 'var(--primary)';
                const stages = ["Screening", "Assessment", "Interviews", "Offer", "Hired"];
                const currentStage = job.stage_index || 0;
                const helpTexts = [
                    "AI is analyzing your fit for this role. Hang tight!",
                    "Great start! Take the technical assessment to prove your skills.",
                    "Time to shine! Use the Prep Hub to ace your upcoming interviews.",
                    "Success! Review your offer details and take the final step.",
                    "Congratulations! You've joined the team. 🎉"
                ];

                card.innerHTML = `
                    <h3>${job.title}</h3>
                    <p style="color: var(--primary); font-weight: 600;">${job.company}</p>
                    
                    <div class="pipeline-stepper" style="margin: 1.5rem 0;">
                        ${stages.map((s, i) => `
                            <div class="step ${i <= currentStage ? 'active' : ''}">
                                <div class="step-dot"></div>
                                <span class="step-label">${s}</span>
                            </div>
                        `).join('')}
                    </div>

                    <div class="glass-card" style="background: rgba(255,255,255,0.03); border: none; padding: 0.8rem; margin-bottom: 1rem;">
                        <p style="font-size: 0.75rem; color: var(--text-secondary); line-height: 1.4;">
                            <i class="fas fa-info-circle" style="color: var(--primary);"></i> ${helpTexts[currentStage]}
                        </p>
                    </div>

                    <div style="margin-top: 1rem; color: ${statusColor}; font-weight: 600; font-size: 0.9rem;">
                        <i class="fas ${job.has_interview ? 'fa-calendar-check' : 'fa-check-circle'}"></i> ${job.status}
                    </div>

                    ${job.interview_details ? `
                        <div class="glass-card" style="margin-top: 1rem; border: 1px dashed var(--primary); background: rgba(99, 102, 241, 0.05); padding: 0.8rem;">
                            <p style="font-size: 0.8rem; margin: 0; color: #fff;">
                                <i class="fas fa-clock" style="color: var(--primary);"></i> <strong>HR Interview Scheduled:</strong>
                            </p>
                            <p style="font-size: 0.85rem; margin: 5px 0 0 0; color: var(--text-secondary);">
                                ${job.interview_details}
                            </p>
                            <div style="margin-top: 0.8rem; display: flex; align-items: center; gap: 0.5rem; font-size: 0.7rem; color: var(--primary);">
                                <i class="fas fa-envelope"></i> Confirmation email sent
                            </div>
                        </div>
                    ` : ''}
                    
                    <div style="display: flex; gap: 0.5rem; margin-top: 1.5rem;">
                        ${currentStage === 1 ? `<button class="btn btn-primary" style="flex: 1; font-size: 0.7rem; padding: 0.4rem;" onclick="showAssessment(${job.job_id}, '${job.title}')">Take Assessment</button>` : ''}
                        ${job.has_interview ? `
                            <button class="btn btn-primary" style="flex: 1; font-size: 0.7rem; padding: 0.4rem;" onclick="loadInterviewPrep(${job.job_id})">Prep Hub</button>
                            <button class="btn" style="flex: 1; font-size: 0.7rem; padding: 0.4rem; background: #4ade80; color: #000; font-weight: 700;" onclick="alert('Joining Interview Call...')">Join Call</button>
                        ` : ''}
                        ${currentStage === 3 ? `<button class="btn btn-primary" style="flex: 1; font-size: 0.7rem; padding: 0.4rem; background: #4ade80; color: #000;" onclick="advanceCandidateStage(currentCandidateId, ${job.job_id}, 3)">Accept Offer</button>` : ''}
                        ${!job.has_interview && currentStage !== 1 && currentStage !== 3 ? `<button class="btn" style="flex: 1; font-size: 0.7rem; padding: 0.4rem; background: rgba(255,255,255,0.05);">Withdraw</button>` : ''}
                    </div>
                `;
                appsGrid.appendChild(card);
            });
        }
    } catch (error) {
        console.error('Error loading applications:', error);
    }
}

// Help Modal Logic
function showHelp() {
    document.getElementById('help-modal').style.display = 'block';
}

function closeHelp() {
    document.getElementById('help-modal').style.display = 'none';
}

// Close modal when clicking outside
window.onclick = function (event) {
    const helpModal = document.getElementById('help-modal');
    const scheduleModal = document.getElementById('schedule-modal');
    if (event.target == helpModal) {
        helpModal.style.display = "none";
    }
    if (event.target == scheduleModal) {
        scheduleModal.style.display = "none";
    }
}

function renderHistory(resumes) {
    const historyList = document.getElementById('resume-history');
    historyList.innerHTML = '';

    resumes.forEach((res, index) => {
        const item = document.createElement('div');
        item.className = 'history-item fade-in';
        item.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <span style="font-weight: 600; font-size: 0.9rem;">Resume #${index + 1}</span>
                    <span class="timestamp">${res.timestamp}</span>
                </div>
                <button class="btn" style="padding: 0.3rem 0.6rem; font-size: 0.7rem; background: rgba(99, 102, 241, 0.1); color: var(--primary);" 
                        onclick="loadHistoricalResume('${res.id}')">Restore</button>
            </div>
            <div style="font-size: 0.7rem; color: var(--text-secondary); margin-top: 0.3rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${res.filename}
            </div>
        `;
        historyList.appendChild(item);
    });
}

async function loadHistoricalResume(resumeId) {
    if (!currentCandidateId) return;

    document.getElementById('loading').style.display = 'block';
    document.getElementById('candidate-results').style.display = 'none';

    try {
        const response = await fetch(`/api/candidate/${currentCandidateId}/resume/${resumeId}`);
        const data = await response.json();
        renderResults(data);
        renderHistory(data.resumes);
        loadCareerTrajectory();
    } catch (error) {
        console.error('Error loading historical resume:', error);
    } finally {
        document.getElementById('loading').style.display = 'none';
    }
}

async function loadCareerTrajectory() {
    if (!currentCandidateId) return;

    try {
        const response = await fetch(`/api/career-trajectory/${currentCandidateId}`);
        const data = await response.json();

        const section = document.getElementById('career-roadmap-section');
        const insights = document.getElementById('trajectory-insights');
        const timeline = document.getElementById('roadmap-timeline');

        section.style.display = 'block';
        insights.textContent = data.insights;
        timeline.innerHTML = '';

        data.trajectory.forEach((step, index) => {
            const node = document.createElement('div');
            node.className = 'roadmap-node fade-in';
            node.style.animationDelay = `${index * 0.2}s`;
            node.innerHTML = `
                <div class="node-icon">${index + 1}</div>
                <div class="node-content">
                    <h4>${step}</h4>
                    <p>${index === 0 ? 'Next Logical Step' : 'Future Milestone'}</p>
                </div>
                ${index < data.trajectory.length - 1 ? '<div class="node-connector"></div>' : ''}
            `;
            timeline.appendChild(node);
        });
    } catch (error) {
        console.error('Error loading trajectory:', error);
    }
}



// HR Interview Management Functions
async function loadHRInterviews(candidateId) {
    try {
        const response = await fetch(`/api/hr/interviews?candidate_id=${candidateId}`);
        const interviews = await response.json();
        return interviews;
    } catch (error) {
        console.error('Error loading HR interviews:', error);
        return [];
    }
}

async function cancelHRInterview(interviewId) {
    if (!confirm('Are you sure you want to cancel this HR interview?')) {
        return;
    }

    try {
        const response = await fetch(`/api/hr/interviews/${interviewId}/cancel`, {
            method: 'POST'
        });

        if (response.ok) {
            alert('HR Interview cancelled');
            return true;
        }
    } catch (error) {
        console.error('Error cancelling HR interview:', error);
    }
    return false;
}

async function submitHRFeedback(interviewId, feedback, rating, interviewerName) {
    try {
        const response = await fetch(`/api/hr/interviews/${interviewId}/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                feedback,
                rating,
                interviewer_name: interviewerName
            })
        });

        if (response.ok) {
            alert('HR Feedback submitted successfully!');
            return true;
        }
    } catch (error) {
        console.error('Error submitting HR feedback:', error);
    }
    return false;
}

// Recruiter Dashboard Logic
async function loadRecruiterJobs() {
    try {
        const response = await fetch('/api/jobs');
        const jobs = await response.json();
        const jobContainer = document.getElementById('job-postings');
        jobContainer.innerHTML = '';

        if (jobs.length === 0) {
            jobContainer.innerHTML = '<div class="glass-card" style="grid-column: 1/-1; text-align: center; padding: 3rem; color: var(--text-secondary);">No jobs posted yet. Click "Post New Job" to start.</div>';
            return;
        }

        jobs.forEach(job => {
            const card = document.createElement('div');
            card.className = 'glass-card job-card fade-in';
            card.innerHTML = `
                <h3>${job.title}</h3>
                <p style="color: var(--primary); font-weight: 600; margin-bottom: 0.5rem;">${job.company}</p>
                <p style="color: var(--text-secondary); height: 80px; overflow: hidden; margin-bottom: 1rem;">${job.description}</p>
                <button class="btn btn-primary" style="width: 100%;" onclick="showRankings(${job.id}, '${job.title}')">View Applicants</button>
            `;
            jobContainer.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading jobs:', error);
    }
}

let blindMode = false;

function toggleBlindMode() {
    blindMode = document.getElementById('blind-mode-toggle').checked;
    const rankingsList = document.getElementById('rankings-list');
    if (rankingsList.dataset.currentJobId) {
        showRankings(rankingsList.dataset.currentJobId, rankingsList.dataset.currentJobTitle);
    }
}

async function showRankings(jobId, jobTitle) {
    const rankingResults = document.getElementById('ranking-results');
    const rankingsList = document.getElementById('rankings-list');
    const rankingTitle = document.getElementById('ranking-title');

    // Store for re-rendering on toggle
    rankingsList.dataset.currentJobId = jobId;
    rankingsList.dataset.currentJobTitle = jobTitle;

    rankingResults.style.display = 'block';
    rankingTitle.textContent = blindMode ? `Blind Analysis for ${jobTitle}` : `Top Candidates for ${jobTitle}`;
    rankingsList.innerHTML = '<p style="text-align: center;">Loading rankings...</p>';

    try {
        const response = await fetch(`/api/rank/${jobId}`);
        const rankings = await response.json();
        rankingsList.innerHTML = '';

        if (rankings.length === 0) {
            rankingsList.innerHTML = '<p style="color: var(--text-secondary); text-align: center;">No applicants yet. Try uploading a resume first!</p>';
            return;
        }

        document.getElementById('export-btn').onclick = () => window.location.href = `/api/rank/${jobId}/export`;

        rankings.forEach(cand => {
            const item = document.createElement('div');
            item.style.padding = '1rem';
            item.style.borderBottom = '1px solid var(--glass-border)';
            item.style.display = 'flex';
            item.style.justifyContent = 'space-between';
            item.style.alignItems = 'center';

            const advanceBtn = `<button class="btn" style="padding: 0.4rem 0.8rem; font-size: 0.8rem; background: rgba(99, 102, 241, 0.1); color: var(--primary); margin-left: 0.5rem;" onclick="advanceCandidateStage('${cand.candidate_id}', ${jobId}, ${cand.stage_index || 0})">Advance</button>`;

            const displayName = blindMode ? `Candidate #${cand.candidate_id.substring(0, 4)}` : cand.name;
            const displayAvatar = blindMode ? '<i class="fas fa-user-secret" style="font-size: 1.2rem; color: var(--primary); margin-right: 0.8rem;"></i>' : '<i class="fas fa-user-circle" style="font-size: 1.2rem; color: var(--text-secondary); margin-right: 0.8rem;"></i>';

            item.innerHTML = `
                <div style="flex: 1; display: flex; align-items: flex-start;">
                    ${displayAvatar}
                    <div>
                        <h4 style="margin: 0">${displayName}</h4>
                        <p style="font-size: 0.7rem; color: var(--primary); font-weight: 600;">Status: ${cand.status || 'Screening'}</p>
                        <div class="skills-list" style="margin-top: 0.3rem;">
                            ${cand.skills.map(s => `<span class="skill-tag" style="padding: 0.1rem 0.4rem; font-size: 0.6rem;">${s}</span>`).join('')}
                        </div>
                        <div style="margin-top: 0.5rem; display: flex; gap: 0.4rem; flex-wrap: wrap;">
                            <button class="btn" style="padding: 0.25rem 0.5rem; font-size: 0.6rem; background: rgba(99, 102, 241, 0.1); color: var(--primary); border: 1px solid var(--primary-glow); border-radius: 4px;" onclick="showVideoAIReport('${cand.candidate_id}')">
                                <i class="fas fa-brain"></i> AI Report
                            </button>
                            ${cand.status === 'Interviews' ? `
                                <button class="btn" style="padding: 0.25rem 0.5rem; font-size: 0.6rem; background: rgba(168, 85, 247, 0.1); color: #a855f7; border: 1px solid rgba(168, 85, 247, 0.2); border-radius: 4px;" onclick="openFeedbackModal('${cand.candidate_id}')">
                                    <i class="fas fa-comment-medical"></i> Log Feedback
                                </button>
                                <button class="btn" style="padding: 0.25rem 0.5rem; font-size: 0.6rem; background: rgba(168, 85, 247, 0.1); color: #a855f7; border: 1px solid rgba(168, 85, 247, 0.2); border-radius: 4px;" onclick="openDecisionSupport('${cand.candidate_id}')">
                                    <i class="fas fa-balance-scale"></i> Decision Hub
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 1rem;">
                    <div style="text-align: right">
                        <div style="font-size: 1.5rem; font-weight: 700; color: var(--primary)">${cand.score}%</div>
                        <div style="font-size: 0.6rem; color: var(--text-secondary);">Match</div>
                    </div>
                    <div id="status-${cand.candidate_id}" style="display: flex; align-items: center;">
                        ${advanceBtn}
                    </div>
                </div>
            `;
            rankingsList.appendChild(item);
        });

        rankingResults.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('Error loading rankings:', error);
    }
}

// Job Posting Logic
function toggleJobForm() {
    const form = document.getElementById('job-form');
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
}

async function submitJob() {
    const title = document.getElementById('job-title').value;
    const company = document.getElementById('job-company').value;
    const skills = document.getElementById('job-skills').value;
    const description = document.getElementById('job-description').value;

    if (!title || !company || !description) {
        alert('Please fill in all required fields.');
        return;
    }

    try {
        const response = await fetch('/api/jobs', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ title, company, skills, description })
        });

        if (response.ok) {
            alert('Job posted successfully!');
            toggleJobForm();
            loadRecruiterJobs();
            // Clear inputs
            document.getElementById('job-title').value = '';
            document.getElementById('job-company').value = '';
            document.getElementById('job-skills').value = '';
            document.getElementById('job-description').value = '';
        }
    } catch (error) {
        console.error('Error posting job:', error);
        alert('Failed to post job.');
    }
}

async function advanceCandidateStage(candidateId, jobId, currentStage) {
    const stages = ["Screening", "Assessment", "Interviews", "Offer", "Hired"];
    const nextStage = stages[currentStage + 1];
    if (!nextStage) return;

    if (nextStage === "Interviews") {
        if (confirm("The 'Interviews' stage is managed via the HR Interview Portal. Would you like to go there now to schedule this interview?")) {
            window.location.href = '/hr-interviews';
        }
        return;
    }

    try {
        const response = await fetch('/api/application/status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ candidate_id: candidateId, job_id: jobId, status: nextStage })
        });
        if (response.ok) {
            alert(`Candidate moved to ${nextStage}!`);
            if (currentCandidateId) loadUserApplications(); // Refresh candidate view if active
            showRankings(jobId, 'Updating...'); // Refresh recruiter view
        }
    } catch (error) { console.error(error); }
}

let activeAssessment = { jobId: null };

function showAssessment(jobId, title) {
    activeAssessment.jobId = jobId;
    document.getElementById('assessment-job-title').textContent = title;
    document.getElementById('assessment-modal').style.display = 'block';
}

async function submitAssessment() {
    try {
        const response = await fetch('/api/assessment/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ candidate_id: currentCandidateId, job_id: activeAssessment.jobId, score: 90 })
        });
        if (response.ok) {
            alert('Assessment Submitted! You have advanced to the Interview stage.');
            document.getElementById('assessment-modal').style.display = 'none';
            loadUserApplications();
        }
    } catch (error) { console.error(error); }
}

// Talent Heatmap Logic
let talentMap = null;
let heatLayer = null;
let migrationLayers = [];

function initTalentHeatmap() {
    if (talentMap) return;
    const loading = document.getElementById('map-loading');

    setTimeout(() => {
        talentMap = L.map('talent-heatmap').setView([20, 0], 2);
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; CARTO',
            subdomains: 'abcd',
            maxZoom: 20
        }).addTo(talentMap);
        loading.style.display = 'none';
        updateTalentHeatmap('python');
    }, 1200);
}

async function updateTalentHeatmap(skill) {
    if (!talentMap) return;
    skill = skill || 'python';
    try {
        const response = await fetch(`/api/talent-heatmap?skill=${skill.toLowerCase()}`);
        const data = await response.json();

        // 1. Heatmap Layer
        if (heatLayer) talentMap.removeLayer(heatLayer);
        const heatPoints = data.points.map(p => [p.lat, p.lng, p.count * 10]);
        heatLayer = L.heatLayer(heatPoints, {
            radius: 25, blur: 15, maxZoom: 13,
            gradient: { 0.4: 'cyan', 0.65: 'lime', 1: 'orange' }
        }).addTo(talentMap);

        // 2. Migration Paths
        migrationLayers.forEach(l => talentMap.removeLayer(l));
        migrationLayers = [];
        data.migration.forEach(flow => {
            const line = L.polyline([flow.source.slice(0, 2), flow.target.slice(0, 2)], {
                color: 'var(--primary)',
                weight: 2,
                className: 'migration-line'
            }).addTo(talentMap);
            line.bindTooltip(flow.label, { className: 'migration-label' });
            migrationLayers.push(line);
        });

        // 3. Stats & Widgets
        const topCity = data.points.sort((a, b) => b.count - a.count)[0] || { city: "Bengaluru", count: 1200 };
        document.getElementById('top-region-name').textContent = topCity.city;
        const total = data.points.reduce((a, b) => a + b.count, 0);
        document.getElementById('talent-count-stat').textContent = `${(total).toLocaleString()}`;
        document.getElementById('growth-rate-stat').textContent = `+${(Math.random() * 5 + 3).toFixed(1)}%`;

        // Diversity Update
        if (data.metrics) {
            const metrics = data.metrics[topCity.city] || data.metrics["Bengaluru"];
            if (metrics) renderDiversityStats(metrics);
        }

        // Market Difficulty Update
        if (data.market) {
            const market = data.market[topCity.city] || data.market["Bengaluru"];
            if (market) updateMarketMeter(market);
        }

        // Final map refresh
        setTimeout(() => talentMap.invalidateSize(), 500);

    } catch (error) { console.error("Heatmap error:", error); }
}

function renderDiversityStats(metrics) {
    const container = document.getElementById('diversity-widget');
    container.innerHTML = '';

    const categories = [
        { label: 'Male', val: metrics.Gender.M, color: 'var(--primary)' },
        { label: 'Female', val: metrics.Gender.F, color: 'var(--secondary)' }
    ];

    categories.forEach(cat => {
        container.innerHTML += `
            <div class="diversity-bar-container">
                <span style="font-size: 0.7rem; width: 50px;">${cat.label}</span>
                <div class="diversity-bar">
                    <div class="diversity-fill" style="width: ${cat.val}%; background: ${cat.color};"></div>
                </div>
                <span style="font-size: 0.7rem;">${cat.val}%</span>
            </div>
        `;
    });
}

function updateMarketMeter(market) {
    const label = document.getElementById('market-difficulty-label');
    const fill = document.getElementById('market-fill');
    const timeToFill = document.getElementById('time-to-fill');
    const competitors = document.getElementById('top-competitors-list');

    label.textContent = market.Difficulty;
    timeToFill.textContent = `Avg Time to Fill: ${market.TimeFill}`;

    // Meter Fill Logic
    const difficultyMap = { 'Low': 25, 'Medium': 50, 'High': 75, 'Extreme': 100 };
    const width = difficultyMap[market.Difficulty] || 50;
    fill.style.width = width + '%';
    fill.className = 'market-fill ' + `difficulty-${market.Difficulty.toLowerCase()}`;

    // Competitors
    if (competitors) {
        competitors.innerHTML = market.TopCompetitors.map(c => `
            <span class="badge" style="font-size: 0.6rem; background: rgba(255,255,255,0.05); border: 1px solid var(--glass-border);">${c}</span>
        `).join('');
    }
}

async function loadTalentAnalytics() {
    const skill = (document.getElementById('talent-skill-search')?.value || 'python').toLowerCase();
    const city = document.getElementById('talent-city-select')?.value || 'Bengaluru';
    try {
        const r = await fetch(`/api/talent-analytics?skill=${skill}&city=${encodeURIComponent(city)}`);
        const d = await r.json();
        renderSkillTrends(d.top_skills, d.skill_trend);
        renderSalaryBenchmarks(d.salary, city);
        renderRemoteProfile(d.remote_profile);
        renderPipelineHealth(d.pipeline_health, d.all_cities_health);
        renderCityComparison(d.all_cities_health);
        renderMigrationSummary();
        // Update KPI badge
        const demandEl = document.getElementById('skill-demand-badge');
        if (demandEl) demandEl.textContent = d.skill_trend?.trend || '+5%';
    } catch (e) { console.error('Analytics error:', e); }
}

function renderSkillTrends(skills, currentTrend) {
    const container = document.getElementById('skill-trends-list');
    if (!container || !skills) return;
    container.innerHTML = skills.map(s => {
        const isUp = s.dir === 'up';
        const color = isUp ? '#4ade80' : '#f87171';
        const icon = isUp ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down';
        return `
            <div style="display:flex; align-items:center; justify-content:space-between; padding: 0.5rem 0; border-bottom: 1px solid rgba(255,255,255,0.04);">
                <div style="display:flex; align-items:center; gap: 0.6rem;">
                    <span style="font-size: 0.7rem; color: var(--text-secondary); width: 18px; text-align:center;">${s.rank}</span>
                    <span style="font-size: 0.85rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">${s.skill}</span>
                </div>
                <div style="display:flex; align-items:center; gap: 0.8rem;">
                    <span style="font-size: 0.7rem; color: var(--text-secondary);">QoQ: ${s.qoq}</span>
                    <span style="font-size: 0.8rem; font-weight: 700; color: ${color};">
                        <i class="fas ${icon}" style="font-size: 0.6rem;"></i> ${s.trend}
                    </span>
                </div>
            </div>`;
    }).join('');
}

function renderSalaryBenchmarks(salary, city) {
    const container = document.getElementById('salary-benchmark-table');
    const label = document.getElementById('salary-city-label');
    const note = document.getElementById('salary-unit-note');
    if (!container || !salary) return;
    if (label) label.textContent = `— ${city}`;
    if (note) note.textContent = `Values in ${salary.currency} ${salary.unit}`;
    const levels = [
        { level: 'Junior', color: 'var(--text-secondary)' },
        { level: 'Mid', color: 'var(--primary)' },
        { level: 'Senior', color: '#facc15' },
        { level: 'Lead', color: '#f472b6' }
    ];
    container.innerHTML = levels.map(l => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding: 0.5rem 0.8rem; background: rgba(255,255,255,0.03); border-radius: 6px; border-left: 3px solid ${l.color};">
            <span style="font-size: 0.75rem; color: var(--text-secondary);">${l.level}</span>
            <span style="font-size: 0.85rem; font-weight: 700; color: ${l.color};">${salary.currency}${salary[l.level]} ${salary.unit}</span>
        </div>`).join('');
}

function renderRemoteProfile(remote) {
    const container = document.getElementById('remote-profile-chart');
    const trendBadge = document.getElementById('remote-trend-badge');
    if (!container || !remote) return;
    if (trendBadge) trendBadge.textContent = remote.trend;
    const modes = [
        { key: 'Remote', color: 'var(--primary)' },
        { key: 'Hybrid', color: '#a855f7' },
        { key: 'OnSite', color: '#64748b' }
    ];
    container.innerHTML = modes.map(m => `
        <div>
            <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom: 0.3rem;">
                <span>${m.key}</span><span style="font-weight:700; color:${m.color}">${remote[m.key]}%</span>
            </div>
            <div class="market-meter" style="margin:0;">
                <div class="market-fill" style="width:${remote[m.key]}%; background:${m.color};"></div>
            </div>
        </div>`).join('');
}

function renderPipelineHealth(health, allCities) {
    if (!health) return;
    const score = document.getElementById('pipeline-score');
    const grade = document.getElementById('pipeline-grade');
    const supply = document.getElementById('ph-supply');
    const growth = document.getElementById('ph-growth');
    const quality = document.getElementById('ph-quality');
    if (score) score.textContent = health.Score;
    if (grade) grade.textContent = health.Grade;
    if (supply) supply.textContent = health.Supply;
    if (growth) { growth.textContent = health.Growth; growth.style.color = health.Growth.startsWith('+') ? '#4ade80' : '#f87171'; }
    if (quality) quality.textContent = health.Quality;

    const container = document.getElementById('all-cities-health');
    if (!container || !allCities) return;
    container.innerHTML = Object.entries(allCities).slice(0, 5).map(([city, h]) => `
        <div style="display:flex; align-items:center; gap: 0.5rem; justify-content:space-between;">
            <span style="font-size:0.7rem; min-width: 90px;">${city}</span>
            <div class="market-meter" style="flex: 1; margin: 0;">
                <div class="market-fill" style="width:${h.Score}%; background: hsl(${h.Score}, 70%, 55%);"></div>
            </div>
            <span style="font-size:0.7rem; font-weight:700; width: 30px; text-align:right; color: hsl(${h.Score}, 70%, 55%);">${h.Grade}</span>
        </div>`).join('');
}

function renderCityComparison(allCities) {
    const tbody = document.getElementById('city-compare-body');
    if (!tbody || !allCities) return;
    const supplyColor = { 'High': '#4ade80', 'Medium': '#facc15', 'Low': '#f87171' };
    tbody.innerHTML = Object.entries(allCities).map(([city, h]) => `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.04);">
            <td style="padding: 0.5rem 0.3rem; font-weight: 500;">${city}</td>
            <td style="padding: 0.5rem 0.3rem; text-align:center; font-weight:700; color: hsl(${h.Score}, 70%, 55%);">${h.Score}</td>
            <td style="padding: 0.5rem 0.3rem; text-align:center; color: ${supplyColor[h.Supply] || 'white'};">${h.Supply}</td>
            <td style="padding: 0.5rem 0.3rem; text-align:center; color: ${h.Growth.startsWith('+') ? '#4ade80' : '#f87171'};">${h.Growth}</td>
        </tr>`).join('');
}

function renderMigrationSummary() {
    const container = document.getElementById('migration-summary-list');
    if (!container) return;
    const flows = [
        { from: '🇮🇳 Bengaluru', to: '🇺🇸 San Francisco', vol: '140/mo', type: 'Senior Eng' },
        { from: '🇬🇧 London', to: '🇩🇪 Berlin', vol: '85/mo', type: 'ML & DevOps' },
        { from: '🇮🇳 Delhi', to: '🇮🇳 Bengaluru', vol: '320/mo', type: 'Internal' },
        { from: '🌐 Remote', to: '🇹🇭 Bangkok', vol: '45/mo', type: 'Nomad Flow' },
    ];
    container.innerHTML = flows.map(f => `
        <div style="display:flex; align-items:center; justify-content:space-between; padding: 0.6rem 0.8rem; background: rgba(168,85,247,0.05); border-radius: 8px; border-left: 3px solid rgba(168,85,247,0.4);">
            <div>
                <div style="font-size:0.8rem; font-weight:600;">${f.from} → ${f.to}</div>
                <div style="font-size:0.7rem; color: var(--text-secondary);">${f.type}</div>
            </div>
            <span style="font-size:0.8rem; font-weight:700; color: #a855f7;">${f.vol}</span>
        </div>`).join('');
}

function switchHubSection(section) {
    document.querySelectorAll('.hub-pane').forEach(p => p.style.display = 'none');
    document.querySelectorAll('.hub-nav-item').forEach(i => i.classList.remove('active'));

    document.getElementById(`hub-${section}-section`).style.display = 'block';

    // Handle specific section activations
    if (section === 'insights') {
        initTalentHeatmap();
        loadTalentAnalytics();
        if (talentMap) {
            setTimeout(() => {
                talentMap.invalidateSize();
            }, 300);
        }
    } else if (section === 'pipeline') {
        loadMasterPipeline();
    }

    // Update active nav item status
    const navItems = document.querySelectorAll('.hub-nav-item');
    navItems.forEach(item => {
        if (item.getAttribute('onclick').includes(`'${section}'`)) {
            item.classList.add('active');
        }
    });

    const extraMetrics = document.getElementById('talent-extra-metrics');
    if (extraMetrics) extraMetrics.style.display = section === 'insights' ? 'block' : 'none';
}

// Video AI Logic
let mediaRecorder = null;
let recordedChunks = [];
let videoTimerInterval = null;

async function startVideoRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        const videoPreview = document.getElementById('video-preview');
        videoPreview.srcObject = stream;

        mediaRecorder = new MediaRecorder(stream);
        recordedChunks = [];

        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) recordedChunks.push(e.data);
        };

        mediaRecorder.onstop = uploadVideoIntro;

        mediaRecorder.start();

        document.getElementById('start-video-btn').style.display = 'none';
        document.getElementById('stop-video-btn').style.display = 'block';
        document.getElementById('recording-indicator').style.display = 'block';

        startVideoTimer();

    } catch (err) {
        console.error("Recording error:", err);
        alert("Please allow camera/microphone access to record your introduction.");
    }
}

function stopVideoRecording() {
    if (mediaRecorder) {
        mediaRecorder.stop();
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
    }

    clearInterval(videoTimerInterval);
    document.getElementById('video-timer').style.display = 'none';
    document.getElementById('stop-video-btn').style.display = 'none';
    document.getElementById('recording-indicator').style.display = 'none';
    document.getElementById('start-video-btn').style.display = 'block';
}

function startVideoTimer() {
    let seconds = 0;
    const timerDisplay = document.getElementById('video-timer');
    timerDisplay.style.display = 'block';

    videoTimerInterval = setInterval(() => {
        seconds++;
        const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
        const secs = (seconds % 60).toString().padStart(2, '0');
        timerDisplay.textContent = `${mins}:${secs}`;
        if (seconds >= 30) stopVideoRecording();
    }, 1000);
}

async function uploadVideoIntro() {
    const statusBox = document.getElementById('video-status-box');
    statusBox.innerHTML = `<p style="font-size: 0.8rem; font-weight: 600;"><i class="fas fa-spinner fa-spin"></i> AI Analyzing Cues...</p>
                           <p style="font-size: 0.7rem; color: var(--text-secondary);">Extracting keywords and sentiment.</p>`;

    // Simulate upload and analysis
    setTimeout(async () => {
        try {
            const response = await fetch('/api/video/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ candidate_id: currentCandidateId || 101 })
            });
            const data = await response.json();

            statusBox.innerHTML = `<p style="font-size: 0.8rem; font-weight: 600; color: #4ade80;"><i class="fas fa-check-circle"></i> AI Analysis Complete</p>
                                   <p style="font-size: 0.7rem; color: var(--text-secondary);">Confidence: ${data.confidence}% | ${data.sentiment}</p>`;

        } catch (error) {
            console.error(error);
            statusBox.innerHTML = `<p style="color: var(--accent);">Analysis failed. Please try again.</p>`;
        }
    }, 2000);
}

async function showVideoAIReport(candidateId) {
    try {
        // Simulated fetch for demo
        const report = {
            confidence: Math.floor(Math.random() * 20) + 75,
            sentiment: "Professional & Energetic",
            transcript: "I am a full-stack engineer with 5 years experience in building AI-integrated web applications. I focus on scalable architecture and clean code...",
            emotions: [
                { label: "Joy", val: "15%" },
                { label: "Confidence", val: "72%" },
                { label: "Interest", val: "13%" }
            ]
        };

        document.getElementById('v-conf-score').textContent = `${report.confidence}%`;
        document.getElementById('v-sentiment-label').textContent = report.sentiment;
        document.getElementById('v-transcript').textContent = `"...${report.transcript}..."`;

        const emotionsDiv = document.getElementById('v-emotions');
        emotionsDiv.innerHTML = report.emotions.map(e => `
            <div style="background: rgba(255,255,255,0.05); padding: 0.4rem 0.8rem; border-radius: 20px; border: 1px solid var(--glass-border); font-size: 0.7rem;">
                <span style="color: var(--text-secondary);">${e.label}:</span> <span style="color: var(--primary); font-weight: 700;">${e.val}</span>
            </div>
        `).join('');

        document.getElementById('video-report-modal').style.display = 'block';

    } catch (error) {
        console.error(error);
    }
}

// Resume Optimization Logic
let activeResumeId = null;

function renderResumeVersions(candidate) {
    const versionsList = document.getElementById('resume-versions-list');
    if (!versionsList) return;

    versionsList.innerHTML = '';
    const resumes = candidate.resumes || [];

    // Set first as active if none set
    if (!activeResumeId && resumes.length > 0) activeResumeId = resumes[0].id;

    resumes.forEach(res => {
        const isActive = res.id === activeResumeId;
        const versionCard = document.createElement('div');
        versionCard.className = `glass-card version-item ${isActive ? 'active-version' : ''}`;
        versionCard.style.padding = '0.8rem';
        versionCard.style.margin = '0';
        versionCard.style.cursor = 'pointer';
        versionCard.style.fontSize = '0.8rem';
        versionCard.style.position = 'relative';
        versionCard.style.border = isActive ? '1px solid var(--secondary)' : '1px solid var(--glass-border)';
        versionCard.style.background = isActive ? 'rgba(168, 85, 247, 0.05)' : 'rgba(255, 255, 255, 0.02)';

        versionCard.onclick = () => {
            activeResumeId = res.id;
            renderResumeVersions(candidate);
            // Refresh dashboard with this version's skills
            displayCandidateDashboard(candidate);
        };

        versionCard.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.3rem;">
                <span style="font-weight: 600; color: ${res.is_optimized ? 'var(--secondary)' : 'var(--text-main)'};">
                    ${res.is_optimized ? '<i class="fas fa-magic"></i> ' : ''}${res.filename.substring(0, 20)}...
                </span>
                <span class="badge" style="background: ${res.ats_score > 90 ? '#4ade80' : 'var(--primary)'}; font-size: 0.6rem;">${res.ats_score} ATS</span>
            </div>
            <div style="font-size: 0.7rem; color: var(--text-secondary);">
                ${res.target_job ? `Target: ${res.target_job}` : 'General / Original'}
            </div>
            ${isActive ? '<div style="position: absolute; top: -5px; right: -5px; background: var(--secondary); color: white; border-radius: 50%; width: 15px; height: 15px; display: flex; align-items: center; justify-content: center; font-size: 0.5rem;"><i class="fas fa-check"></i></div>' : ''}
        `;
        versionsList.appendChild(versionCard);
    });
}

async function optimizeForJob(jobId) {
    if (!currentCandidateId) return;

    // UI Feedback
    const loadingOverlay = document.createElement('div');
    loadingOverlay.style = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(10, 10, 18, 0.9); z-index: 9999; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(5px);";
    loadingOverlay.innerHTML = `
        <div style="text-align: center;">
            <i class="fas fa-magic fa-spin" style="font-size: 3rem; color: var(--secondary); margin-bottom: 1.5rem;"></i>
            <h2 style="color: white; margin-bottom: 0.5rem;">AI Tailoring Resume...</h2>
            <p style="color: var(--text-secondary);">Optimizing content for job-specific keywords.</p>
        </div>
    `;
    document.body.appendChild(loadingOverlay);

    try {
        const response = await fetch('/api/resume/optimize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                candidate_id: currentCandidateId,
                job_id: jobId,
                resume_id: activeResumeId
            })
        });

        const data = await response.json();

        // Remove overlay
        document.body.removeChild(loadingOverlay);

        if (data.new_version) {
            activeResumeId = data.new_version.id;
            // Fetch updated candidate to refresh lists
            const candResp = await fetch(`/api/candidate/${currentCandidateId}`);
            const updatedCand = await candResp.json();
            displayCandidateDashboard(updatedCand);
            alert(`Resume successfully optimized for ATS! Compatibility Score: ${data.new_version.ats_score}%`);
        }
    } catch (error) {
        document.body.removeChild(loadingOverlay);
        console.error("Optimization error:", error);
    }
}

function displayCandidateDashboard(candidate) {
    if (candidate) {
        renderResults(candidate);
    }
}

// Collaborative Hiring Logic
let currentCandidateForFeedback = null;

function openFeedbackModal(candidateId) {
    currentCandidateForFeedback = candidateId;
    document.getElementById('feedback-modal').style.display = 'block';
}

async function submitInterviewerFeedback() {
    const interviewer = document.getElementById('f-interviewer').value;
    const tech = document.getElementById('f-tech').value;
    const culture = document.getElementById('f-culture').value;
    const comm = document.getElementById('f-comm').value;
    const comments = document.getElementById('f-comments').value;

    if (!interviewer || !comments) {
        alert("Please provide name and comments.");
        return;
    }

    try {
        const response = await fetch('/api/feedback/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                candidate_id: currentCandidateForFeedback,
                interviewer,
                ratings: { technical: parseInt(tech), culture: parseInt(culture), communication: parseInt(comm) },
                comments
            })
        });

        if (response.ok) {
            alert("Feedback submitted successfully!");
            document.getElementById('feedback-modal').style.display = 'none';
        }
    } catch (error) {
        console.error("Error submitting feedback:", error);
    }
}

async function openDecisionSupport(candidateId) {
    const modal = document.getElementById('decision-modal');
    modal.style.display = 'block';

    try {
        const response = await fetch(`/api/feedback/synthesize/${candidateId}`);
        const data = await response.json();

        if (data.error) {
            alert(data.error);
            modal.style.display = 'none';
            return;
        }

        document.getElementById('d-consensus-score').textContent = `${data.overall_score}%`;
        document.getElementById('d-summary').textContent = data.summary;

        const consensusList = document.getElementById('d-consensus-list');
        consensusList.innerHTML = data.consensus.map(c => `<li>${c.trait}: ${c.sentiment} (${c.score.toFixed(1)}/5)</li>`).join('') || '<li>No clear consensus yet.</li>';

        const conflictList = document.getElementById('d-conflicts-list');
        conflictList.innerHTML = data.conflicts.map(c => `<li>${c.trait}: ${c.details}</li>`).join('') || '<li>No significant conflicts detected.</li>';

        const badge = document.getElementById('d-recommendation-badge');
        if (data.overall_score > 80) {
            badge.innerHTML = '<span class="badge" style="background: #4ade80; color: white;">Strong Hire</span>';
        } else if (data.overall_score > 60) {
            badge.innerHTML = '<span class="badge" style="background: var(--secondary); color: white;">Probable Hire</span>';
        } else {
            badge.innerHTML = '<span class="badge" style="background: #f87171; color: white;">Caution</span>';
        }
    } catch (error) {
        console.error("Error fetching synthesis:", error);
    }
}
async function loadMasterPipeline() {
    const container = document.getElementById('master-pipeline-list');
    if (!container) return;

    try {
        const response = await fetch('/api/hr/all-applicants');
        const applicants = await response.json();

        if (applicants.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 3rem; color: var(--text-secondary);">No applications found in the pipeline yet.</div>';
            return;
        }

        container.innerHTML = `
            <div style="overflow-x: auto;">
                <table style="width: 100%; border-collapse: collapse; font-size: 0.9rem;">
                    <thead>
                        <tr style="text-align: left; border-bottom: 1px solid var(--glass-border); color: var(--text-secondary);">
                            <th style="padding: 1rem;">Candidate</th>
                            <th style="padding: 1rem;">Job Role</th>
                            <th style="padding: 1rem;">Status</th>
                            <th style="padding: 1rem;">AI Match</th>
                            <th style="padding: 1rem;">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${applicants.map(app => `
                            <tr style="border-bottom: 1px solid rgba(255,255,255,0.03); transition: background 0.3s;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background='transparent'">
                                <td style="padding: 1rem;">
                                    <div style="display: flex; align-items: center; gap: 0.8rem;">
                                        <div style="width: 32px; height: 32px; border-radius: 50%; background: var(--primary-glow); display: flex; align-items: center; justify-content: center; font-weight: bold; color: var(--primary); font-size: 0.7rem;">
                                            ${app.candidate_name.split(' ').map(n => n[0]).join('')}
                                        </div>
                                        <div>
                                            <div style="font-weight: 600;">${app.candidate_name}</div>
                                            <div style="font-size: 0.7rem; color: var(--text-secondary);">ID: ${app.candidate_id.substring(0, 8)}</div>
                                        </div>
                                    </div>
                                </td>
                                <td style="padding: 1rem;">
                                    <div style="font-weight: 500;">${app.job_title}</div>
                                    <div style="font-size: 0.7rem; color: var(--text-secondary);">${app.company}</div>
                                </td>
                                <td style="padding: 1rem;">
                                    <span class="badge" style="background: ${app.status === 'Interviews' ? 'rgba(168, 85, 247, 0.1)' : 'rgba(99, 102, 241, 0.1)'}; color: ${app.status === 'Interviews' ? '#a855f7' : 'var(--primary)'}; border: none; font-size: 0.7rem;">
                                        ${app.status}
                                    </span>
                                </td>
                                <td style="padding: 1rem;">
                                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                                        <div style="flex: 1; height: 4px; background: rgba(255,255,255,0.05); border-radius: 2px; width: 60px;">
                                            <div style="height: 100%; width: ${app.score}%; background: ${app.score > 80 ? '#4ade80' : 'var(--primary)'}; border-radius: 2px;"></div>
                                        </div>
                                        <span style="font-weight: 700;">${app.score}%</span>
                                    </div>
                                </td>
                                <td style="padding: 1rem;">
                                    <button class="btn" style="padding: 0.4rem 0.8rem; font-size: 0.7rem; background: rgba(99, 102, 241, 0.1); color: var(--primary);" onclick="window.location.href='/hr-interviews'">
                                        Manage
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        console.error('Error loading master pipeline:', error);
        container.innerHTML = '<div style="color: #ef4444; text-align: center; padding: 2rem;">Failed to load pipeline data.</div>';
    }
}
