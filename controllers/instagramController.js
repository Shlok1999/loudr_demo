const request = require("request");
const service = require("../services/instagramService");

exports.proxyImage = (req, res) => {
    const imageUrl = req.query.url;
    if (!imageUrl) {
        return res.status(400).send("Missing url query param");
    }

    const options = {
        url: imageUrl,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.71 Safari/537.36'
        }
    };

    request(options)
        .on('error', (err) => {
            res.status(500).send("Error proxying image");
        })
        .on('response', (response) => {
            res.header("Cross-Origin-Resource-Policy", "cross-origin");
            res.header("Access-Control-Allow-Origin", "*");
        })
        .pipe(res);
};

exports.profile = async (req, res) => {
    const username = req.params.username;
    const session = req.headers['x-session-id'] || req.query.sessionid;
    console.log(`[instagramController] GET /instagram/${username} - Session ID Present: ${!!session}`);
    
    try {
        const options = {};
        if (session) {
            let cleanSession = session;
            if (cleanSession.startsWith('sessionid=')) {
                cleanSession = cleanSession.substring('sessionid='.length);
            }
            options.session = `sessionid=${encodeURIComponent(decodeURIComponent(cleanSession))}`;
        }
        const data = await service.getProfile(username, options);
        res.json(data);
    } catch (err) {
        console.error(`[instagramController] GET /instagram/${username} failed:`, err.message || err, err.stack);
        res.status(500).json({
            error: err.message || err
        });
    }
};

exports.posts = async (req, res) => {
    const username = req.params.username;
    const session = req.headers['x-session-id'] || req.query.sessionid;
    console.log(`[instagramController] GET /instagram/${username}/posts - Session ID Present: ${!!session}`);

    try {
        const options = {};
        if (session) {
            let cleanSession = session;
            if (cleanSession.startsWith('sessionid=')) {
                cleanSession = cleanSession.substring('sessionid='.length);
            }
            options.session = `sessionid=${encodeURIComponent(decodeURIComponent(cleanSession))}`;
        }
        const data = await service.getPosts(username, options);
        res.json(data);
    } catch (err) {
        console.error(`[instagramController] GET /instagram/${username}/posts failed:`, err.message || err, err.stack);
        res.status(500).json({
            error: err.message || err
        });
    }
};

exports.comments = async (req, res) => {
    const shortcode = req.params.shortcode;
    const session = req.headers['x-session-id'] || req.query.sessionid;
    console.log(`[instagramController] GET /instagram/post/${shortcode}/comments - Session ID Present: ${!!session}`);

    try {
        const options = {
            count: req.query.count ? parseInt(req.query.count, 10) : 24
        };
        if (session) {
            let cleanSession = session;
            if (cleanSession.startsWith('sessionid=')) {
                cleanSession = cleanSession.substring('sessionid='.length);
            }
            options.session = `sessionid=${encodeURIComponent(decodeURIComponent(cleanSession))}`;
        }
        const data = await service.getComments(shortcode, options);
        res.json(data);
    } catch (err) {
        console.error(`[instagramController] GET /instagram/post/${shortcode}/comments failed:`, err.message || err, err.stack);
        res.status(500).json({
            error: err.message || err
        });
    }
};

const https = require("https");

exports.summarize = async (req, res) => {
    try {
        const { username, stats, posts } = req.body;
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(400).json({
                error: "GEMINI_API_KEY is not configured on the API server. Please set the GEMINI_API_KEY environment variable to enable performance summaries."
            });
        }

        if (!posts || !Array.isArray(posts) || posts.length === 0) {
            return res.status(400).json({
                error: "No posts data provided to summarize."
            });
        }

        // Calculate basic metrics
        const totalPosts = posts.length;
        let totalLikes = 0;
        let totalComments = 0;
        let videoCount = 0;
        let topPost = null;

        posts.forEach(post => {
            totalLikes += (post.likes || 0);
            totalComments += (post.comments_count || 0);
            if (post.is_video) videoCount++;
            
            const score = (post.likes || 0) + (post.comments_count || 0) * 2;
            if (!topPost || score > ((topPost.likes || 0) + (topPost.comments_count || 0) * 2)) {
                topPost = post;
            }
        });

        const avgLikes = totalPosts > 0 ? (totalLikes / totalPosts).toFixed(1) : 0;
        const avgComments = totalPosts > 0 ? (totalComments / totalPosts).toFixed(1) : 0;
        const videoRatio = totalPosts > 0 ? ((videoCount / totalPosts) * 100).toFixed(0) : 0;

        // Construct a prompt
        const prompt = `You are a world-class social media strategist and Instagram growth analyst.
Analyze the following Instagram profile performance data and create a premium, action-oriented performance report.

PROFILE SUMMARY:
- Username: @${username}
- Total Followers: ${stats.followers || "N/A"}
- Total Following: ${stats.following || "N/A"}
- Total Posts Count (overall): ${stats.totalPosts || "N/A"}

SAMPLE OF SCRAPED POSTS ANALYZED:
- Number of posts analyzed: ${totalPosts}
- Average Likes (on sample): ${avgLikes}
- Average Comments (on sample): ${avgComments}
- Media Type Mix: ${videoRatio}% Video, ${100 - videoRatio}% Image/Carousel
${topPost ? `- Top Performing Post: "${topPost.caption ? topPost.caption.substring(0, 100).replace(/\n/g, ' ') + '...' : 'No caption'}" (${topPost.likes} likes, ${topPost.comments_count} comments)` : ''}

POSTS DETAILS:
${posts.map((p, i) => `[Post ${i + 1}]
- Date: ${p.taken_at_timestamp ? new Date(p.taken_at_timestamp * 1000).toISOString().split('T')[0] : 'N/A'}
- Likes: ${p.likes}
- Comments: ${p.comments_count}
- Type: ${p.is_video ? 'Video' : 'Image/Carousel'}
- Caption: ${p.caption ? p.caption.trim().replace(/\n/g, ' ') : '(No caption)'}
`).join('\n')}

Based on this data, provide a professional analysis. Organize your response in markdown:

### Executive Summary
Provide a high-level assessment of the profile's current visual identity, engagement rate, and general content strategy. Be specific about their strengths.

### Content Performance Analysis
- **Top Content & Format**: What themes, captions, or topics generated the highest engagement? Compare the effectiveness of Videos vs. Images/Carousels.
- **Engagement Drivers**: Identify patterns in high-performing posts (e.g. caption length, call-to-actions, visual themes).

### Strategic Recommendations
Provide exactly 3 actionable, highly specific recommendations for @${username} to increase engagement, expand reach, and improve their content output. Make sure they are directly tied to the analyzed posts.`;

        // Call Google Gemini API
        const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        const requestBody = JSON.stringify({
            contents: [
                {
                    parts: [
                        {
                            text: prompt
                        }
                    ]
                }
            ]
        });

        const apiResponse = await new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const options = {
                hostname: parsedUrl.hostname,
                path: parsedUrl.pathname + parsedUrl.search,
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Content-Length": Buffer.byteLength(requestBody)
                }
            };

            const req = https.request(options, (res) => {
                let data = "";
                res.on("data", (chunk) => {
                    data += chunk;
                });
                res.on("end", () => {
                    resolve({ statusCode: res.statusCode, body: data });
                });
            });

            req.on("error", (err) => {
                reject(err);
            });

            req.write(requestBody);
            req.end();
        });

        if (apiResponse.statusCode !== 200) {
            console.error("Gemini API Error Response:", apiResponse.body);
            let parsedErr;
            try {
                parsedErr = JSON.parse(apiResponse.body);
            } catch (e) {}
            const errMsg = parsedErr && parsedErr.error && parsedErr.error.message
                ? parsedErr.error.message
                : `Gemini API returned status code ${apiResponse.statusCode}`;
            return res.status(502).json({ error: errMsg });
        }

        const resData = JSON.parse(apiResponse.body);
        if (
            resData.candidates &&
            resData.candidates[0] &&
            resData.candidates[0].content &&
            resData.candidates[0].content.parts &&
            resData.candidates[0].content.parts[0]
        ) {
            const summaryText = resData.candidates[0].content.parts[0].text;
            return res.json({ summary: summaryText });
        } else {
            console.error("Unexpected Gemini API response structure:", JSON.stringify(resData, null, 2));
            return res.status(502).json({ error: "Failed to parse content from Gemini API." });
        }

    } catch (err) {
        console.error("Summarize Error:", err);
        res.status(500).json({ error: err.message || err });
    }
};

const growthPlanSchema = {
  type: "OBJECT",
  properties: {
    diagnosis: {
      type: "OBJECT",
      properties: {
        bottleneck: { type: "STRING", description: "The primary growth bottleneck identified." },
        strengths: { type: "ARRAY", items: { type: "STRING" }, description: "Strengths found in current posts." },
        nichePositioning: { type: "STRING", description: "How the account compares to average niche profiles." }
      },
      required: ["bottleneck", "strengths", "nichePositioning"]
    },
    weeklyObjectives: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          metric: { type: "STRING", description: "Metric target, e.g. Comments count, reels views, saves." },
          target: { type: "STRING", description: "Numerical or qualitative target." },
          strategy: { type: "STRING", description: "Method to achieve this target." }
        },
        required: ["metric", "target", "strategy"]
      }
    },
    contentCalendar: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          day: { type: "STRING", description: "Day of the week (e.g., Monday)" },
          format: { type: "STRING", description: "Post format (e.g. REEL, CAROUSEL, IMAGE, STORY)" },
          topic: { type: "STRING", description: "Core topic of the post." },
          visualBrief: { type: "STRING", description: "Design guidelines or video storyboard instructions." },
          captionHook: { type: "STRING", description: "The first 3 lines of caption written to grab attention." },
          callToAction: { type: "STRING", description: "Ending prompt to drive saves, shares, or comments." }
        },
        required: ["day", "format", "topic", "visualBrief", "captionHook", "callToAction"]
      }
    },
    tacticalPivots: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "Immediate adjustments to make based on the latest scraped post results."
    }
  },
  required: ["diagnosis", "weeklyObjectives", "contentCalendar", "tacticalPivots"]
};

exports.planGrowth = async (req, res) => {
    try {
        const { username, stats, posts } = req.body;
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(400).json({
                error: "GEMINI_API_KEY is not configured on the API server. Please set the GEMINI_API_KEY environment variable to enable growth reports."
            });
        }

        if (!posts || !Array.isArray(posts) || posts.length === 0) {
            return res.status(400).json({
                error: "No posts data provided for growth analysis."
            });
        }

        // Calculate metrics
        const totalPosts = posts.length;
        let totalLikes = 0;
        let totalComments = 0;
        let videoCount = 0;
        let topPost = null;

        posts.forEach(post => {
            totalLikes += (post.likes || 0);
            totalComments += (post.comments_count || 0);
            if (post.is_video) videoCount++;
            
            const score = (post.likes || 0) + (post.comments_count || 0) * 2;
            if (!topPost || score > ((topPost.likes || 0) + (topPost.comments_count || 0) * 2)) {
                topPost = post;
            }
        });

        const avgLikes = totalPosts > 0 ? (totalLikes / totalPosts).toFixed(1) : 0;
        const avgComments = totalPosts > 0 ? (totalComments / totalPosts).toFixed(1) : 0;
        const videoRatio = totalPosts > 0 ? ((videoCount / totalPosts) * 100).toFixed(0) : 0;

        const systemInstruction = `You are a world-class growth agent and social media strategist for Instagram channels. 
Analyze the metrics of the profile and posts provided. 
Your goal is to devise a structural growth plan focusing on increasing engagement, follower acquisition, and profile positioning. 
Return your plan strictly formatted as a JSON object matching the requested schema.`;

        const userPrompt = `
PROFILE DATA:
- Username: @${username}
- Total Followers: ${stats.followers || "N/A"}
- Total Following: ${stats.following || "N/A"}
- Total Posts Count (overall): ${stats.totalPosts || "N/A"}

SAMPLE OF SCRAPED POSTS ANALYZED:
- Number of posts analyzed: ${totalPosts}
- Average Likes (on sample): ${avgLikes}
- Average Comments (on sample): ${avgComments}
- Media Type Mix: ${videoRatio}% Video, ${100 - videoRatio}% Image/Carousel
${topPost ? `- Top Performing Post: "${topPost.caption ? topPost.caption.substring(0, 100).replace(/\n/g, ' ') + '...' : 'No caption'}" (${topPost.likes} likes, ${topPost.comments_count} comments)` : ''}

POSTS DETAILS:
${posts.map((p, i) => `[Post ${i + 1}]
- Date: ${p.taken_at_timestamp ? new Date(p.taken_at_timestamp * 1000).toISOString().split('T')[0] : 'N/A'}
- Likes: ${p.likes}
- Comments: ${p.comments_count}
- Type: ${p.is_video ? 'Video' : 'Image/Carousel'}
- Caption: ${p.caption ? p.caption.trim().replace(/\n/g, ' ') : '(No caption)'}
`).join('\n')}

Generate the weekly growth plan JSON. Make the content calendar topics and hooks highly relevant to this niche.`;

        const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        const requestBody = JSON.stringify({
            contents: [
                {
                    parts: [
                        {
                            text: userPrompt
                        }
                    ]
                }
            ],
            systemInstruction: {
                parts: [
                    {
                        text: systemInstruction
                    }
                ]
            },
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: growthPlanSchema,
                temperature: 0.2
            }
        });

        const apiResponse = await new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const options = {
                hostname: parsedUrl.hostname,
                path: parsedUrl.pathname + parsedUrl.search,
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Content-Length": Buffer.byteLength(requestBody)
                }
            };

            const req = https.request(options, (res) => {
                let data = "";
                res.on("data", (chunk) => {
                    data += chunk;
                });
                res.on("end", () => {
                    resolve({ statusCode: res.statusCode, body: data });
                });
            });

            req.on("error", (err) => {
                reject(err);
            });

            req.write(requestBody);
            req.end();
        });

        if (apiResponse.statusCode !== 200) {
            console.error("Gemini API Error Response:", apiResponse.body);
            let parsedErr;
            try {
                parsedErr = JSON.parse(apiResponse.body);
            } catch (e) {}
            const errMsg = parsedErr && parsedErr.error && parsedErr.error.message
                ? parsedErr.error.message
                : `Gemini API returned status code ${apiResponse.statusCode}`;
            return res.status(502).json({ error: errMsg });
        }

        const resData = JSON.parse(apiResponse.body);
        if (
            resData.candidates &&
            resData.candidates[0] &&
            resData.candidates[0].content &&
            resData.candidates[0].content.parts &&
            resData.candidates[0].content.parts[0]
        ) {
            const planJsonText = resData.candidates[0].content.parts[0].text;
            let planJson;
            try {
                planJson = JSON.parse(planJsonText);
            } catch (e) {
                console.error("Failed to parse inner JSON response:", planJsonText);
                return res.status(502).json({ error: "Failed to parse growth plan from Gemini API response." });
            }
            return res.json(planJson);
        } else {
            console.error("Unexpected Gemini API response structure:", JSON.stringify(resData, null, 2));
            return res.status(502).json({ error: "Failed to parse content from Gemini API." });
        }

    } catch (err) {
        console.error("Plan Growth Error:", err);
        res.status(500).json({ error: err.message || err });
    }
};