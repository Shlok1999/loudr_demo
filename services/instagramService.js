const Instagram = require("../build/index.js");

exports.getProfile = async (username, options = {}) => {
    // Avoid passing session cookie to web_profile_info as Instagram blocks timeline media when sessionid is sent standalone
    const fetchOptions = { ...options };
    delete fetchOptions.session;
    
    const profile = await Instagram.getUserMeta(username, fetchOptions);
    return profile;
};

exports.getPosts = async (username, options = {}) => {
    // Avoid passing session cookie to web_profile_info as Instagram blocks timeline media when sessionid is sent standalone
    const fetchOptions = { ...options };
    delete fetchOptions.session;
    
    const profile = await Instagram.getUserMeta(username, fetchOptions);
    if (profile && profile.graphql && profile.graphql.user && profile.graphql.user.edge_owner_to_timeline_media) {
        const edges = profile.graphql.user.edge_owner_to_timeline_media.edges || [];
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
    return [];
};

exports.getComments = async (shortcode, options = {}) => {
    const result = await Instagram.comments(shortcode, options);
    return result.collector || [];
};