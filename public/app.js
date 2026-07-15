// Base API URL config
const API_BASE_URL = `${window.location.origin}/instagram`;

// DOM Element Selectors
const usernameInput = document.getElementById("username-input");
const sessionInput = document.getElementById("session-input");
const submitBtn = document.getElementById("submit-btn");

const landingState = document.getElementById("landing-state");
const loadingState = document.getElementById("loading-state");
const errorState = document.getElementById("error-state");
const dashboardState = document.getElementById("dashboard-state");
const errorMessage = document.getElementById("error-message");

// Profile Details Elements
const profilePic = document.getElementById("profile-pic");
const profileVerified = document.getElementById("profile-verified");
const profileFullname = document.getElementById("profile-fullname");
const profileUsername = document.getElementById("profile-username");
const profileBio = document.getElementById("profile-bio");
const profileLinks = document.getElementById("profile-links");

// Stats Elements
const statPosts = document.getElementById("stat-posts");
const statFollowers = document.getElementById("stat-followers");
const statFollowing = document.getElementById("stat-following");
const postsCountSubtitle = document.getElementById("posts-count-subtitle");

// Posts Container
const postsContainer = document.getElementById("posts-container");

// Comments Drawer Elements
const commentsDrawer = document.getElementById("comments-drawer");
const commentDrawerCount = document.getElementById("comment-drawer-count");
const commentsLoading = document.getElementById("comments-loading");
const commentsError = document.getElementById("comments-error");
const commentsList = document.getElementById("comments-list");
const commentsEmpty = document.getElementById("comments-empty");

// Local App State
let currentScrapedUser = "";
let lastScrapedUserStats = null;
let lastScrapedPosts = [];
let lastScrapedUsername = "";

// Show/Hide States
function transitionState(state) {
    landingState.classList.add("hidden");
    loadingState.classList.add("hidden");
    errorState.classList.add("hidden");
    dashboardState.classList.add("hidden");

    if (state === "landing") landingState.classList.remove("hidden");
    else if (state === "loading") loadingState.classList.remove("hidden");
    else if (state === "error") errorState.classList.remove("hidden");
    else if (state === "dashboard") dashboardState.classList.remove("hidden");
}

// Tooltip Toggle
function toggleTooltip(event) {
    event.stopPropagation();
    const tooltip = document.getElementById("session-tooltip");
    tooltip.classList.toggle("hidden");
}

// Close tooltip when clicking elsewhere
document.addEventListener("click", () => {
    const tooltip = document.getElementById("session-tooltip");
    if (tooltip) {
        tooltip.classList.add("hidden");
    }
});

// Format Numbers to thousands/millions (K/M)
function formatNumber(num) {
    if (!num) return "0";
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    }
    if (num >= 1000) {
        return (num / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    }
    return num.toLocaleString();
}

// Retry fetch trigger
function retryFetch() {
    if (currentScrapedUser) {
        usernameInput.value = currentScrapedUser;
        document.getElementById("scraper-form").requestSubmit();
    }
}

// Scrape Submit Handler
async function handleScrape(event) {
    event.preventDefault();
    
    const username = usernameInput.value.trim().toLowerCase();
    const session = sessionInput.value.trim();
    
    if (!username) return;
    
    currentScrapedUser = username;
    transitionState("loading");
    
    const accessToken = localStorage.getItem("loudr_access_token") || "";
    
    // Setup Headers
    const headers = {};
    if (session) {
        headers["x-session-id"] = session;
    }
    if (accessToken) {
        headers["x-access-token"] = accessToken;
    }

    try {
        // Fetch Profile Details
        const queryParams = session ? `?sessionid=${encodeURIComponent(session)}` : "";
        const profileUrl = `${API_BASE_URL}/${username}${queryParams}`;
        
        console.log(`Fetching profile: ${profileUrl}`);
        const profileResponse = await fetch(profileUrl, { headers });
        if (!profileResponse.ok) {
            if (profileResponse.status === 401) {
                localStorage.removeItem("loudr_access_token");
                window.location.reload();
                return;
            }
            let errMsg = `Failed to fetch profile (Status: ${profileResponse.status})`;
            try {
                const errData = await profileResponse.json();
                if (errData && errData.error) {
                    errMsg = errData.error;
                }
            } catch (e) {}
            throw new Error(errMsg);
        }
        const profileData = await profileResponse.json();
        const user = profileData.graphql.user;
        
        // Fetch Posts Feed
        const postsUrl = `${API_BASE_URL}/${username}/posts${queryParams}`;
        console.log(`Fetching posts: ${postsUrl}`);
        const postsResponse = await fetch(postsUrl, { headers });
        if (!postsResponse.ok) {
            if (postsResponse.status === 401) {
                localStorage.removeItem("loudr_access_token");
                window.location.reload();
                return;
            }
            let errMsg = `Failed to fetch posts (Status: ${postsResponse.status})`;
            try {
                const errData = await postsResponse.json();
                if (errData && errData.error) {
                    errMsg = errData.error;
                }
            } catch (e) {}
            throw new Error(errMsg);
        }
        const postsData = await postsResponse.json();

        // Render Profile details
        profilePic.src = `${API_BASE_URL}/proxy/image?url=${encodeURIComponent(user.profile_pic_url_hd || user.profile_pic_url)}`;
        profileFullname.textContent = user.full_name || user.username;
        profileUsername.textContent = `@${user.username}`;
        profileBio.textContent = user.biography || "No biography provided.";
        
        if (user.is_verified) {
            profileVerified.classList.remove("hidden");
        } else {
            profileVerified.classList.add("hidden");
        }

        // Render Stats
        statPosts.textContent = formatNumber(user.edge_owner_to_timeline_media.count);
        statFollowers.textContent = formatNumber(user.edge_followed_by.count);
        statFollowing.textContent = formatNumber(user.edge_follow.count);

        // Render Links
        profileLinks.innerHTML = "";
        if (user.bio_links && user.bio_links.length > 0) {
            user.bio_links.forEach(link => {
                const linkTag = document.createElement("a");
                linkTag.href = link.url;
                linkTag.target = "_blank";
                linkTag.className = "bio-link-tag";
                linkTag.innerHTML = `<i class="fa-solid fa-link"></i> ${link.title || link.url.replace(/^https?:\/\/(www\.)?/, "")}`;
                profileLinks.appendChild(linkTag);
            });
        }
        
        if (user.external_url) {
            const extLinkTag = document.createElement("a");
            extLinkTag.href = user.external_url;
            extLinkTag.target = "_blank";
            extLinkTag.className = "bio-link-tag";
            extLinkTag.innerHTML = `<i class="fa-solid fa-earth-americas"></i> ${user.external_url.replace(/^https?:\/\/(www\.)?/, "")}`;
            profileLinks.appendChild(extLinkTag);
        }

        // Render Posts Grid
        postsContainer.innerHTML = "";
        postsCountSubtitle.textContent = `Showing latest ${postsData.length} posts`;

        if (postsData.length === 0) {
            postsContainer.innerHTML = `
                <div class="center-state" style="grid-column: 1/-1; min-height: 200px;">
                    <div>
                        <i class="fa-regular fa-folder-open" style="font-size: 32px; color: var(--text-muted); margin-bottom: 12px;"></i>
                        <p style="color: var(--text-muted);">No posts available for this user.</p>
                    </div>
                </div>
            `;
        } else {
            postsData.forEach(post => {
                const postCard = document.createElement("div");
                postCard.className = "post-card";
                postCard.setAttribute("data-shortcode", post.shortcode);
                postCard.setAttribute("data-comments-count", post.comments_count);
                postCard.onclick = () => showComments(post.shortcode, post.comments_count);

                const img = document.createElement("img");
                img.src = `${API_BASE_URL}/proxy/image?url=${encodeURIComponent(post.display_url)}`;
                img.alt = "Post media";
                img.className = "post-image";
                img.loading = "lazy";
                postCard.appendChild(img);

                if (post.is_video) {
                    const videoIcon = document.createElement("div");
                    videoIcon.className = "post-video-icon";
                    videoIcon.innerHTML = `<i class="fa-solid fa-video"></i>`;
                    postCard.appendChild(videoIcon);
                }

                const overlay = document.createElement("div");
                overlay.className = "post-overlay";
                overlay.innerHTML = `
                    <div class="post-overlay-stats">
                        <span class="overlay-stat-item"><i class="fa-solid fa-heart"></i> ${formatNumber(post.likes)}</span>
                        <span class="overlay-stat-item"><i class="fa-solid fa-comment"></i> ${formatNumber(post.comments_count)}</span>
                    </div>
                    <p class="post-overlay-caption">${post.caption || "No caption"}</p>
                `;
                postCard.appendChild(overlay);

                postsContainer.appendChild(postCard);
            });
        }

        // Cache details for summary generation
        lastScrapedUsername = username;
        lastScrapedUserStats = {
            followers: user.edge_followed_by.count,
            following: user.edge_follow.count,
            totalPosts: user.edge_owner_to_timeline_media.count
        };
        lastScrapedPosts = postsData;

        // Reset summary elements and trigger generation
        document.getElementById("summary-empty").classList.add("hidden");
        document.getElementById("summary-content").classList.add("hidden");
        document.getElementById("summary-error").classList.add("hidden");
        document.getElementById("summary-loading").classList.remove("hidden");

        generatePerformanceSummary(lastScrapedUsername, lastScrapedUserStats, lastScrapedPosts);

        // Reset growth elements and trigger generation
        document.getElementById("growth-empty").classList.add("hidden");
        document.getElementById("growth-content").classList.add("hidden");
        document.getElementById("growth-error").classList.add("hidden");
        document.getElementById("growth-loading").classList.remove("hidden");

        generateGrowthPlan(lastScrapedUsername, lastScrapedUserStats, lastScrapedPosts);

        transitionState("dashboard");
    } catch (err) {
        console.error("Scrape Error:", err);
        let msg = err.message || "An unexpected request error occurred.";
        
        if (msg.toLowerCase().includes("data") || msg.toLowerCase().includes("content type") || msg.toLowerCase().includes("403") || msg.toLowerCase().includes("302")) {
            msg += `<br><br><div style="font-size: 12px; background: rgba(245, 158, 11, 0.08); border-left: 3px solid #f59e0b; padding: 12px; border-radius: 4px; margin-top: 12px; text-align: left; color: var(--text-muted); line-height: 1.4;">
                <strong><i class="fa-solid fa-circle-info" style="color: #f59e0b; margin-right: 6px;"></i>Cloud Scrape Note:</strong><br>
                Since this app is hosted on Render, Instagram blocks unauthenticated datacenter requests. Please enter a valid <strong>Session ID</strong> in the sidebar configuration and try again.
            </div>`;
            errorMessage.innerHTML = msg;
        } else {
            errorMessage.textContent = msg;
        }
        
        transitionState("error");
    }
}

// Comments Overlay View
async function showComments(shortcode, count) {
    const session = sessionInput.value.trim();
    
    // Open comments drawer
    commentsDrawer.classList.remove("hidden");
    document.body.style.overflow = "hidden"; // Disable background scrolling
    
    commentDrawerCount.textContent = formatNumber(count);
    
    // Reset view
    commentsList.innerHTML = "";
    commentsLoading.classList.remove("hidden");
    commentsError.classList.add("hidden");
    commentsEmpty.classList.add("hidden");

    // Check if session ID is provided
    if (!session) {
        commentsLoading.classList.add("hidden");
        commentsError.classList.remove("hidden");
        document.getElementById("comments-error-msg").innerHTML = `
            <i class="fa-solid fa-triangle-exclamation"></i>
            <span style="display: block; margin-top: 8px;"><strong>Session ID Required</strong></span>
            <span style="display: block; font-size: 12px; color: var(--text-muted); margin-top: 4px;">To access post comments, you must provide your Instagram Session ID in the sidebar.</span>
        `;
        return;
    }

    try {
        const queryParams = `?sessionid=${encodeURIComponent(session)}&count=50`;
        const commentsUrl = `${API_BASE_URL}/post/${shortcode}/comments${queryParams}`;
        
        const accessToken = localStorage.getItem("loudr_access_token") || "";
        const headers = {};
        if (session) {
            headers["x-session-id"] = session;
        }
        if (accessToken) {
            headers["x-access-token"] = accessToken;
        }
        
        console.log(`Fetching comments: ${commentsUrl}`);
        const response = await fetch(commentsUrl, { headers });
        if (!response.ok) {
            if (response.status === 401) {
                localStorage.removeItem("loudr_access_token");
                window.location.reload();
                return;
            }
            let errMsg = `Failed to fetch comments (Status: ${response.status})`;
            try {
                const errData = await response.json();
                if (errData && errData.error) {
                    errMsg = errData.error;
                }
            } catch (e) {}
            throw new Error(errMsg);
        }
        const commentsData = await response.json();

        commentsLoading.classList.add("hidden");

        if (commentsData.error) {
            throw new Error(commentsData.error);
        }

        if (commentsData.length === 0) {
            commentsEmpty.classList.remove("hidden");
        } else {
            commentsData.forEach(comment => {
                const commentItem = document.createElement("div");
                commentItem.className = "comment-item";
                
                const timeStr = new Date(comment.created_at * 1000).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric'
                });

                commentItem.innerHTML = `
                    <img src="${API_BASE_URL}/proxy/image?url=${encodeURIComponent(comment.owner.profile_pic_url)}" alt="${comment.owner.username}" class="comment-avatar" onerror="this.src='https://www.instagram.com/static/images/anonymousUser.jpg/c516e692115b.jpg'">
                    <div class="comment-body">
                        <div class="comment-meta">
                            <span class="comment-author">${comment.owner.username}</span>
                            ${comment.owner.is_verified ? '<i class="fa-solid fa-circle-check comment-author-badge"></i>' : ''}
                            <span class="comment-date">• ${timeStr}</span>
                        </div>
                        <p class="comment-text">${comment.text}</p>
                        <div class="comment-footer-stats">
                            <span class="comment-stat"><i class="fa-solid fa-heart"></i> ${comment.likes} like${comment.likes !== 1 ? 's' : ''}</span>
                        </div>
                    </div>
                `;
                commentsList.appendChild(commentItem);
            });
        }
    } catch (err) {
        console.error("Comments Error:", err);
        commentsLoading.classList.add("hidden");
        commentsError.classList.remove("hidden");
        document.getElementById("comments-error-msg").innerHTML = `
            <i class="fa-solid fa-circle-exmark" style="color: #ef4444;"></i>
            <span style="display: block; margin-top: 8px;"><strong>Failed to retrieve comments</strong></span>
            <span style="display: block; font-size: 12px; color: var(--text-muted); margin-top: 4px;">${err.message || "Ensure your Session ID is valid and has not expired."}</span>
        `;
    }
}

// Close comments drawer
function hideCommentsDrawer() {
    commentsDrawer.classList.add("hidden");
    document.body.style.overflow = ""; // Re-enable background scrolling
}

function closeCommentsDrawer(event) {
    if (event.target === commentsDrawer) {
        hideCommentsDrawer();
    }
}

// --- Sidebar Tab Navigation ---
function switchSidebarTab(tabName) {
    const tabSearch = document.getElementById("tab-search");
    const tabSummary = document.getElementById("tab-summary");
    const tabGrowth = document.getElementById("tab-growth");
    const panelSearch = document.getElementById("panel-search");
    const panelSummary = document.getElementById("panel-summary");
    const panelGrowth = document.getElementById("panel-growth");

    // Reset all tabs & panels
    tabSearch.classList.remove("active");
    tabSummary.classList.remove("active");
    tabGrowth.classList.remove("active");
    panelSearch.classList.add("hidden");
    panelSummary.classList.add("hidden");
    panelGrowth.classList.add("hidden");

    if (tabName === "search") {
        tabSearch.classList.add("active");
        panelSearch.classList.remove("hidden");
    } else if (tabName === "summary") {
        tabSummary.classList.add("active");
        panelSummary.classList.remove("hidden");
    } else if (tabName === "growth") {
        tabGrowth.classList.add("active");
        panelGrowth.classList.remove("hidden");
    }
}

// --- Generate Performance Summary via Gemini API ---
async function generatePerformanceSummary(username, userStats, postsData) {
    const loadingView = document.getElementById("summary-loading");
    const errorView = document.getElementById("summary-error");
    const contentView = document.getElementById("summary-content");
    const emptyView = document.getElementById("summary-empty");
    const errorText = document.getElementById("summary-error-text");
    const aiOutput = document.getElementById("summary-ai-output");

    const avgLikesEl = document.getElementById("mini-avg-likes");
    const avgCommentsEl = document.getElementById("mini-avg-comments");

    // Check if there is data
    if (!postsData || postsData.length === 0) {
        emptyView.classList.remove("hidden");
        loadingView.classList.add("hidden");
        errorView.classList.add("hidden");
        contentView.classList.add("hidden");
        return;
    }

    // Compute client-side metrics for mini cards
    let totalLikes = 0;
    let totalComments = 0;
    postsData.forEach(p => {
        totalLikes += (p.likes || 0);
        totalComments += (p.comments_count || 0);
    });

    const avgLikes = (totalLikes / postsData.length).toFixed(0);
    const avgComments = (totalComments / postsData.length).toFixed(0);

    avgLikesEl.textContent = formatNumber(parseInt(avgLikes));
    avgCommentsEl.textContent = formatNumber(parseInt(avgComments));

    // Show loading spinner
    loadingView.classList.remove("hidden");
    emptyView.classList.add("hidden");
    errorView.classList.add("hidden");
    contentView.classList.add("hidden");

    try {
        const accessToken = localStorage.getItem("loudr_access_token") || "";
        const headers = {
            "Content-Type": "application/json"
        };
        if (accessToken) {
            headers["x-access-token"] = accessToken;
        }

        const response = await fetch(`${window.location.origin}/instagram/summarize`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                username,
                stats: userStats,
                posts: postsData
            })
        });

        const data = await response.json();

        loadingView.classList.add("hidden");

        if (!response.ok || data.error) {
            if (response.status === 401) {
                localStorage.removeItem("loudr_access_token");
                window.location.reload();
                return;
            }
            throw new Error(data.error || `Server returned status code ${response.status}`);
        }

        // Render summary text
        aiOutput.innerHTML = parseSummaryMarkdown(data.summary);
        contentView.classList.remove("hidden");
    } catch (err) {
        console.error("Summary Generation Error:", err);
        loadingView.classList.add("hidden");
        errorView.classList.remove("hidden");

        // Premium alert styling for API Key Configuration instructions
        if (err.message.includes("GEMINI_API_KEY") || err.message.includes("API key")) {
            errorText.innerHTML = `
                <div class="alert-key-missing">
                    <strong>GEMINI_API_KEY Missing</strong>
                    <p>The backend requires a Gemini API Key. Please restart your server with the variable set, for example:</p>
                    <code style="display:block; background:#12162f; padding:8px; border-radius:6px; margin-top:6px; font-size:11px; text-align:left; color:#f3f4f6; border: 1px solid var(--border-glass)">
                        GEMINI_API_KEY="your-key-here" npm run start
                    </code>
                </div>
            `;
        } else {
            errorText.textContent = err.message || "Failed to generate report using Gemini.";
        }
    }
}

// --- Retry Summary Generation ---
function retrySummary() {
    if (lastScrapedUsername) {
        generatePerformanceSummary(lastScrapedUsername, lastScrapedUserStats, lastScrapedPosts);
    }
}

// --- Basic Regex-based Markdown Parser ---
function parseSummaryMarkdown(text) {
    if (!text) return "";
    let html = text;
    
    // Escape standard HTML tags for safety
    html = html
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    
    // Bold: **text**
    html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    
    // Italic: *text*
    html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
    
    // Headings
    html = html.replace(/^\s*###\s+(.*)$/gm, "<h3>$1</h3>");
    html = html.replace(/^\s*##\s+(.*)$/gm, "<h2>$1</h2>");
    html = html.replace(/^\s*#\s+(.*)$/gm, "<h1>$1</h1>");
    
    // Unordered lists - replace "- item" or "* item" with list elements
    html = html.replace(/^\s*[-*]\s+(.*)$/gm, "<li>$1</li>");
    
    // Wrap consecutive list items in ul tags
    html = html.replace(/(<li>.*?<\/li>)+/g, "<ul>$&</ul>");
    
    // Paragraphs and breaks
    html = html.replace(/\n\n/g, "</p><p>");
    html = html.replace(/\n/g, "<br>");
    
    // Fix double tags
    html = html.replace(/<p>\s*<ul>/g, "<ul>").replace(/<\/ul>\s*<\/p>/g, "</ul>");
    
    return html;
}

// --- Generate Interactive Growth Plan via Gemini API ---
async function generateGrowthPlan(username, userStats, postsData) {
    const loadingView = document.getElementById("growth-loading");
    const errorView = document.getElementById("growth-error");
    const contentView = document.getElementById("growth-content");
    const emptyView = document.getElementById("growth-empty");
    const errorText = document.getElementById("growth-error-text");

    const bottleneckEl = document.getElementById("growth-bottleneck");
    const strengthsEl = document.getElementById("growth-strengths");
    const positioningEl = document.getElementById("growth-positioning");
    const objectivesEl = document.getElementById("growth-objectives");
    const calendarEl = document.getElementById("growth-calendar");
    const pivotsEl = document.getElementById("growth-pivots");

    if (!postsData || postsData.length === 0) {
        emptyView.classList.remove("hidden");
        loadingView.classList.add("hidden");
        errorView.classList.add("hidden");
        contentView.classList.add("hidden");
        return;
    }

    // Show loading spinner
    loadingView.classList.remove("hidden");
    emptyView.classList.add("hidden");
    errorView.classList.add("hidden");
    contentView.classList.add("hidden");

    try {
        const accessToken = localStorage.getItem("loudr_access_token") || "";
        const headers = {
            "Content-Type": "application/json"
        };
        if (accessToken) {
            headers["x-access-token"] = accessToken;
        }

        const response = await fetch(`${window.location.origin}/instagram/plan-growth`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                username,
                stats: userStats,
                posts: postsData
            })
        });

        const data = await response.json();

        loadingView.classList.add("hidden");

        if (!response.ok || data.error) {
            if (response.status === 401) {
                localStorage.removeItem("loudr_access_token");
                window.location.reload();
                return;
            }
            throw new Error(data.error || `Server returned status code ${response.status}`);
        }

        // 1. Render Diagnosis
        bottleneckEl.textContent = data.diagnosis.bottleneck;
        strengthsEl.innerHTML = (data.diagnosis.strengths || []).map(s => `<li>${s}</li>`).join("");
        positioningEl.textContent = data.diagnosis.nichePositioning;

        // 2. Render Objectives
        objectivesEl.innerHTML = (data.weeklyObjectives || []).map(obj => `
            <div class="growth-objective-card">
                <div class="obj-header">
                    <span class="obj-metric">${obj.metric}</span>
                    <span class="obj-target">${obj.target}</span>
                </div>
                <p class="obj-strategy">${obj.strategy}</p>
            </div>
        `).join("");

        // 3. Render Content Schedule Cards
        calendarEl.innerHTML = (data.contentCalendar || []).map((post, idx) => `
            <div class="calendar-day-card">
                <div class="day-header">
                    <span class="day-name">${post.day}</span>
                    <span class="format-badge format-${(post.format || "IMAGE").toLowerCase()}">${post.format || "IMAGE"}</span>
                </div>
                <h5>${post.topic}</h5>
                <p class="visual-desc"><strong>Visual brief:</strong> ${post.visualBrief}</p>
                <div class="accordion">
                    <div class="accordion-title" onclick="toggleGrowthAccordion(this)">
                        <span>Copy Suite</span>
                        <i class="fa-solid fa-chevron-down"></i>
                    </div>
                    <div class="accordion-content hidden">
                        <p><strong>Hook:</strong> <span class="copy-box">${post.captionHook}</span></p>
                        <p><strong>CTA:</strong> <span class="copy-box">${post.callToAction}</span></p>
                    </div>
                </div>
            </div>
        `).join("");

        // 4. Render Tactical Pivots
        pivotsEl.innerHTML = (data.tacticalPivots || []).map(pivot => `<li>${pivot}</li>`).join("");

        contentView.classList.remove("hidden");
    } catch (err) {
        console.error("Growth Generation Error:", err);
        loadingView.classList.add("hidden");
        errorView.classList.remove("hidden");

        if (err.message.includes("GEMINI_API_KEY") || err.message.includes("API key")) {
            errorText.innerHTML = `
                <div class="alert-key-missing">
                    <strong>GEMINI_API_KEY Missing</strong>
                    <p>The backend requires a Gemini API Key. Please restart your server with the variable set, for example:</p>
                    <code style="display:block; background:#12162f; padding:8px; border-radius:6px; margin-top:6px; font-size:11px; text-align:left; color:#f3f4f6; border: 1px solid var(--border-glass)">
                        GEMINI_API_KEY="your-key-here" npm run start
                    </code>
                </div>
            `;
        } else {
            errorText.textContent = err.message || "Failed to plan growth strategy.";
        }
    }
}

// --- Toggle Content Schedule Card Copy Suite Accordions ---
function toggleGrowthAccordion(headerElement) {
    const accordionContent = headerElement.nextElementSibling;
    const icon = headerElement.querySelector("i");
    
    if (accordionContent) {
        accordionContent.classList.toggle("hidden");
        if (accordionContent.classList.contains("hidden")) {
            icon.className = "fa-solid fa-chevron-down";
        } else {
            icon.className = "fa-solid fa-chevron-up";
        }
    }
}

// --- Retry Growth Plan ---
function retryGrowthPlan() {
    if (lastScrapedUsername) {
        generateGrowthPlan(lastScrapedUsername, lastScrapedUserStats, lastScrapedPosts);
    }
}

// --- Authentication Flow ---
async function checkAuth() {
    const token = localStorage.getItem("loudr_access_token") || "";
    
    try {
        const response = await fetch(`${window.location.origin}/instagram/verify-auth`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-access-token": token
            }
        });
        
        if (response.ok) {
            // Authorized or no password configured on the backend
            document.getElementById("login-screen").classList.add("hidden");
            document.getElementById("main-dashboard").classList.remove("hidden");
        } else {
            // Unauthorized
            localStorage.removeItem("loudr_access_token");
            document.getElementById("main-dashboard").classList.add("hidden");
            document.getElementById("login-screen").classList.remove("hidden");
        }
    } catch (err) {
        console.error("Auth check failed:", err);
        document.getElementById("main-dashboard").classList.add("hidden");
        document.getElementById("login-screen").classList.remove("hidden");
    }
}

async function handleLoginSubmit(event) {
    event.preventDefault();
    const passwordInput = document.getElementById("login-password");
    const errorMsg = document.getElementById("login-error-msg");
    const errorText = document.getElementById("login-error-text");
    const submitBtn = document.getElementById("login-submit-btn");
    const loader = document.getElementById("login-btn-loader");
    
    const password = passwordInput.value.trim();
    if (!password) return;
    
    errorMsg.classList.add("hidden");
    submitBtn.disabled = true;
    loader.classList.remove("hidden");
    
    try {
        const response = await fetch(`${window.location.origin}/instagram/verify-auth`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-access-token": password
            }
        });
        
        if (response.ok) {
            localStorage.setItem("loudr_access_token", password);
            passwordInput.value = "";
            document.getElementById("login-screen").classList.add("hidden");
            document.getElementById("main-dashboard").classList.remove("hidden");
        } else {
            let errMsg = "Access Denied: Invalid Password";
            try {
                const data = await response.json();
                if (data.error) errMsg = data.error;
            } catch (e) {}
            errorText.textContent = errMsg;
            errorMsg.classList.remove("hidden");
        }
    } catch (err) {
        console.error("Login request failed:", err);
        errorText.textContent = "Connection error. Please try again.";
        errorMsg.classList.remove("hidden");
    } finally {
        submitBtn.disabled = false;
        loader.classList.add("hidden");
    }
}

function handleLogout() {
    localStorage.removeItem("loudr_access_token");
    window.location.reload();
}

function toggleLoginPasswordVisible() {
    const pwdInput = document.getElementById("login-password");
    const icon = document.getElementById("toggle-login-pwd");
    if (pwdInput.type === "password") {
        pwdInput.type = "text";
        icon.classList.remove("fa-eye-slash");
        icon.classList.add("fa-eye");
    } else {
        pwdInput.type = "password";
        icon.classList.remove("fa-eye");
        icon.classList.add("fa-eye-slash");
    }
}

// Call checkAuth on DOM load
document.addEventListener("DOMContentLoaded", checkAuth);
