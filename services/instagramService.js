const Instagram = require("../build/index.js");

exports.getProfile = async (username, options = {}) => {
    const fetchOptions = { ...options };
    if (!fetchOptions.session) {
        delete fetchOptions.session;
    }
    
    console.log(`[instagramService] Calling getUserMeta for username "${username}" with options:`, JSON.stringify(fetchOptions));
    try {
        const profile = await Instagram.getUserMeta(username, fetchOptions);
        console.log(`[instagramService] getUserMeta succeeded for "${username}"`);
        return profile;
    } catch (err) {
        console.error(`[instagramService] getUserMeta failed for "${username}":`, err.message || err);
        throw err;
    }
};

exports.getPosts = async (username, options = {}) => {
    const fetchOptions = { ...options };
    if (!fetchOptions.session) {
        delete fetchOptions.session;
    }
    
    console.log(`[instagramService] Fetching profile metadata for posts extraction for "${username}" with options:`, JSON.stringify(fetchOptions));
    try {
        const profile = await Instagram.getUserMeta(username, fetchOptions);
        console.log(`[instagramService] Fetch profile metadata for posts extraction succeeded for "${username}"`);
        if (profile && profile.graphql && profile.graphql.user && profile.graphql.user.edge_owner_to_timeline_media) {
            const edges = profile.graphql.user.edge_owner_to_timeline_media.edges || [];
            console.log(`[instagramService] Extracted ${edges.length} posts for user "${username}"`);
            return edges.map(edge => {
                const node = edge.node;
                return {
                    id: node.id,
                    shortcode: node.shortcode,
                    display_url: node.display_url,
                    caption: node.edge_media_to_caption && node.edge_media_to_caption.edges.length > 0
                        ? node.edge_media_to_caption.edges[0].node.text
                        : "",
                    likes: node.edge_liked_by ? node.edge_liked_by.count : 0,
                    comments_count: node.edge_media_to_comment ? node.edge_media_to_comment.count : 0,
                    is_video: node.is_video,
                    taken_at_timestamp: node.taken_at_timestamp,
                    url: `https://www.instagram.com/p/${node.shortcode}/`
                };
            });
        }
        console.warn(`[instagramService] Profile response structure is missing edge_owner_to_timeline_media for "${username}"`);
        return [];
    } catch (err) {
        console.error(`[instagramService] Fetching posts failed for "${username}":`, err.message || err);
        throw err;
    }
};

exports.getComments = async (shortcode, options = {}) => {
    console.log(`[instagramService] Calling comments scraping for shortcode "${shortcode}" with options:`, JSON.stringify(options));
    try {
        const result = await Instagram.comments(shortcode, options);
        const list = result.collector || [];
        console.log(`[instagramService] Scraped ${list.length} comments for post "${shortcode}"`);
        return list;
    } catch (err) {
        console.error(`[instagramService] Comments scraping failed for post "${shortcode}":`, err.message || err);
        throw err;
    }
};