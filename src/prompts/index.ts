import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ConfluenceClient } from "../confluence/client.js";

export function registerPrompts(server: McpServer, confluenceClient: ConfluenceClient) {
  // Confluence page creation prompt
  server.registerPrompt(
    "confluence_create_page_prompt",
    {
      title: "Create Confluence Page",
      description: "Template for creating a new Confluence page with structured content",
      argsSchema: {
        pageTitle: z.string().describe("Title of the new page"),
        spaceKey: z.string().describe("Key of the space to create the page in"),
        contentType: z.enum(["documentation", "meeting-notes", "requirements", "tutorial", "general"]).describe("Type of content to create"),
        mainTopic: z.string().describe("Main topic or subject of the page"),
      },
    },
    async ({ pageTitle, spaceKey, contentType, mainTopic }) => {
      const templates = {
        documentation: `
<p>This page documents ${mainTopic}.</p>

<h2>Overview</h2>
<p>[Provide a brief overview of ${mainTopic}]</p>

<h2>Purpose</h2>
<p>[Explain the purpose and goals]</p>

<h2>Details</h2>
<p>[Provide detailed information]</p>

<h2>Examples</h2>
<p>[Include relevant examples]</p>

<h2>Related Resources</h2>
<ul>
<li>[Link to related documentation]</li>
<li>[Link to related tools]</li>
</ul>
`,
        "meeting-notes": `
<p>Meeting notes for ${mainTopic}</p>

<h2>Meeting Details</h2>
<ul>
<li><strong>Date:</strong> [Date]</li>
<li><strong>Time:</strong> [Time]</li>
<li><strong>Attendees:</strong> [List attendees]</li>
<li><strong>Meeting Type:</strong> ${mainTopic}</li>
</ul>

<h2>Agenda</h2>
<ol>
<li>[Agenda item 1]</li>
<li>[Agenda item 2]</li>
</ol>

<h2>Discussion Points</h2>
<p>[Main discussion topics and decisions]</p>

<h2>Action Items</h2>
<table>
<tr><th>Action Item</th><th>Owner</th><th>Due Date</th><th>Status</th></tr>
<tr><td>[Action description]</td><td>[Person]</td><td>[Date]</td><td>[Status]</td></tr>
</table>

<h2>Next Steps</h2>
<p>[Outline next steps and follow-up actions]</p>
`,
        requirements: `
<p>Requirements documentation for ${mainTopic}</p>

<h2>Background</h2>
<p>[Provide context and background information]</p>

<h2>Functional Requirements</h2>
<ol>
<li>[Functional requirement 1]</li>
<li>[Functional requirement 2]</li>
</ol>

<h2>Non-Functional Requirements</h2>
<ul>
<li><strong>Performance:</strong> [Performance requirements]</li>
<li><strong>Security:</strong> [Security requirements]</li>
<li><strong>Usability:</strong> [Usability requirements]</li>
</ul>

<h2>Acceptance Criteria</h2>
<p>[Define clear acceptance criteria]</p>

<h2>Dependencies</h2>
<p>[List any dependencies or constraints]</p>
`,
        tutorial: `
<p>Tutorial: ${mainTopic}</p>

<h2>Prerequisites</h2>
<ul>
<li>[What users need to know beforehand]</li>
<li>[Required tools or software]</li>
</ul>

<h2>Learning Objectives</h2>
<p>After completing this tutorial, you will be able to:</p>
<ul>
<li>[Learning objective 1]</li>
<li>[Learning objective 2]</li>
</ul>

<h2>Step-by-Step Instructions</h2>
<h3>Step 1: [First step]</h3>
<p>[Detailed instructions for step 1]</p>

<h3>Step 2: [Second step]</h3>
<p>[Detailed instructions for step 2]</p>

<h2>Troubleshooting</h2>
<p>[Common issues and solutions]</p>

<h2>What's Next?</h2>
<p>[Suggest next steps or advanced topics]</p>
`,
        general: `
<p>This page covers ${mainTopic}.</p>

<h2>Introduction</h2>
<p>[Introduce the topic]</p>

<h2>Main Content</h2>
<p>[Main content goes here]</p>

<h2>Key Points</h2>
<ul>
<li>[Key point 1]</li>
<li>[Key point 2]</li>
</ul>

<h2>Conclusion</h2>
<p>[Summarize the main points]</p>
`
      };

      const template = templates[contentType as keyof typeof templates];

      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Please help me create a Confluence page with the following details:

**Title:** ${pageTitle}
**Space:** ${spaceKey}
**Content Type:** ${contentType}
**Topic:** ${mainTopic}

Here's a template to get you started:

${template}

Please customize this template based on the specific topic and add relevant content. Make sure to:
1. Replace placeholder text with actual content
2. Ensure the content is relevant to "${mainTopic}"
3. Follow Confluence storage format (HTML-like syntax)
4. Include proper headings and structure

Would you like me to create this page now, or would you like to modify the content first?`,
            },
          },
        ],
      };
    }
  );

  // Confluence search assistance prompt
  server.registerPrompt(
    "confluence_search_help",
    {
      title: "Confluence Search Help",
      description: "Get help with constructing effective Confluence searches using CQL",
      argsSchema: {
        searchGoal: z.string().describe("What you're trying to find or accomplish"),
        knownInfo: z.string().optional().describe("Any information you already know (space, author, date range, etc.)"),
      },
    },
    async ({ searchGoal, knownInfo }) => {
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `I need help searching Confluence for: ${searchGoal}

${knownInfo ? `Additional information I know: ${knownInfo}` : ''}

Can you help me construct an effective search query? Here are some options:

**Simple Text Search:**
- Best for finding pages containing specific keywords
- Example: "API documentation"

**CQL (Confluence Query Language) Search:**
- More powerful and precise
- Examples:
  - \`space = "DEV" and title ~ "API"\` - Find pages in DEV space with "API" in title
  - \`creator = "john.doe" and created >= "2024-01-01"\` - Find pages created by john.doe since Jan 1, 2024
  - \`text ~ "configuration" and space in ("DEV", "OPS")\` - Find pages containing "configuration" in DEV or OPS spaces
  - \`parent = "12345678"\` - Find child pages of page with ID 12345678
  - \`label = "important" and lastmodified >= now("-1w")\` - Find pages with "important" label modified in last week

**Common CQL Fields:**
- \`space\` - Space key
- \`title\` - Page title
- \`text\` - Page content
- \`creator\` - Page creator
- \`contributor\` - Anyone who edited the page
- \`created\` - Creation date
- \`lastmodified\` - Last modification date
- \`parent\` - Parent page ID
- \`ancestor\` - Ancestor page ID
- \`label\` - Page labels

Based on your search goal, what type of search would work best?`,
            },
          },
        ],
      };
    }
  );

  // Content formatting prompt
  server.registerPrompt(
    "confluence_format_content",
    {
      title: "Format Content for Confluence",
      description: "Help format existing content for Confluence storage format",
      argsSchema: {
        rawContent: z.string().describe("The raw content to format"),
        contentSource: z.enum(["markdown", "plain-text", "word-doc", "other"]).describe("Source format of the content"),
      },
    },
    async ({ rawContent, contentSource }) => {
      const conversionTips = {
        markdown: `
**Markdown to Confluence conversion tips:**
- # Heading → <h1>Heading</h1>
- ## Heading → <h2>Heading</h2>
- **bold** → <strong>bold</strong>
- *italic* → <em>italic</em>
- [link](url) → <a href="url">link</a>
- \`code\` → <code>code</code>
- \`\`\`code block\`\`\` → <ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[code]]></ac:plain-text-body></ac:structured-macro>
- - list item → <ul><li>list item</li></ul>
- 1. numbered → <ol><li>numbered</li></ol>
`,
        "plain-text": `
**Plain text to Confluence conversion tips:**
- Add proper HTML structure with <h1>, <h2> headings
- Wrap paragraphs in <p> tags
- Convert line breaks to proper HTML formatting
- Add <strong> and <em> tags for emphasis
- Create proper lists with <ul>/<ol> and <li> tags
`,
        "word-doc": `
**Word document to Confluence conversion tips:**
- Copy and paste often works, but may need cleanup
- Replace Word-specific formatting with HTML
- Convert tables to proper HTML table structure
- Handle images by uploading them separately
- Clean up any proprietary formatting codes
`,
        other: `
**General content formatting tips:**
- Use standard HTML tags for structure
- Ensure proper nesting of elements
- Add semantic markup where appropriate
- Consider using Confluence macros for special content
`
      };

      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Please help me convert this ${contentSource} content to Confluence storage format:

**Original Content:**
${rawContent}

${conversionTips[contentSource as keyof typeof conversionTips]}

**Confluence Storage Format Guidelines:**
- Use HTML-like syntax
- Properly close all tags
- Use <h1>, <h2>, <h3> for headings
- Use <p> for paragraphs
- Use <strong> for bold, <em> for italic
- Use <ul><li> for bullet lists, <ol><li> for numbered lists
- Use <a href="url">text</a> for links
- Use <code> for inline code
- For code blocks, use: <ac:structured-macro ac:name="code"><ac:parameter ac:name="language">LANGUAGE</ac:parameter><ac:plain-text-body><![CDATA[CODE]]></ac:plain-text-body></ac:structured-macro>

Please provide the converted content in Confluence storage format, maintaining the original structure and meaning while making it properly formatted for Confluence.`,
            },
          },
        ],
      };
    }
  );
}
