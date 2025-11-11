# Kimi K2 Thinking Demo App

A web application that demonstrates the Kimi K2 Thinking model's extended reasoning and multi-tool capabilities. This demo showcases real-time thinking processes, tool execution, and comprehensive research reports.

## Features

- **Real-time Thinking Display**: Watch the AI's reasoning process unfold in real-time
- **Multi-tool Execution**: See web searches, data analysis, and PDF generation in action
- **Comprehensive Metrics**: Track thinking tokens, tool calls, elapsed time, and more
- **Beautiful UI**: Three-column layout with independent scrolling panels
- **Streaming Responses**: Server-sent events for instant feedback
- **Example Prompts**: Quick-start with pre-configured research queries

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v3
- **UI**: React 18
- **Markdown Rendering**: react-markdown with GitHub Flavored Markdown
- **PDF Generation**: pdf-lib
- **API Integration**: OpenRouter API (routing to Kimi K2 Thinking via Moonshot)
- **Web Search**: Tavily API

## Tools Available to Kimi K2

### 1. web_search
Search the web for information using Tavily API. Returns relevant search results with URLs and content.

### 2. analyze_data
Execute Python-like code for data analysis and visualization. Can create charts, calculate statistics, and process data.

### 3. create_pdf_report
Generate professional PDF reports with given content, sections, and data.

## Getting Started

### Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- OpenRouter API key (for Kimi K2 Thinking model via Moonshot)
- Tavily API key (for web search)

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd researcher
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env.local
   ```

4. Edit `.env.local` and add your API keys:
   ```
   OPENROUTER_API_KEY=your_openrouter_api_key
   TAVILY_API_KEY=your_tavily_api_key
   ```

5. Run the development server:
   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000) in your browser

## Example Queries

Try these example prompts to see the full capabilities:

1. **Product Research**:
   > Research Notion, Obsidian, and Roam Research. Find pricing, create a comparison chart, and generate a PDF report.

2. **AI Tools Analysis**:
   > Analyze the top 3 AI coding assistants. Research pricing and features, create visualizations, and export a PDF.

3. **Cloud Storage Comparison**:
   > Research cloud storage providers. Find pricing tiers, calculate cost per GB, create a chart, and generate a PDF decision matrix.

## Project Structure

```
researcher/
├── app/
│   ├── api/
│   │   └── chat/
│   │       └── route.ts          # API route for Kimi K2 integration
│   ├── globals.css               # Global styles with Tailwind
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Main UI component
├── components/                   # Reusable React components (if needed)
├── lib/
│   ├── tools/
│   │   └── index.ts              # Tool implementations
│   └── types.ts                  # TypeScript type definitions
├── public/                       # Static assets
├── .env.example                  # Environment variables template
├── .gitignore                    # Git ignore rules
├── next.config.js                # Next.js configuration
├── package.json                  # Dependencies and scripts
├── postcss.config.js             # PostCSS configuration
├── tailwind.config.ts            # Tailwind CSS configuration
└── tsconfig.json                 # TypeScript configuration
```

## UI Layout

The application features a responsive three-column layout:

1. **Left Column - Thinking Process**: Displays the AI's reasoning as it happens
2. **Middle Column - Tool Calls**: Shows tool execution with arguments and results
3. **Right Column - Research Report**: Final markdown-formatted research output

Each column:
- Has a fixed height of 600px
- Scrolls independently
- Auto-scrolls to latest content
- Features custom styled scrollbars

## API Integration

### OpenRouter API (Kimi K2 via Moonshot)

The app uses the OpenRouter API which routes to Moonshot's Kimi K2 model:

- **Model**: `moonshotai/kimi-k2-thinking`
- **Streaming**: Enabled for real-time responses
- **Tools**: Three custom tools (web_search, analyze_data, create_pdf_report)
- **Temperature**: 0.7 for balanced creativity and accuracy

### Tavily API

Web search functionality powered by Tavily:

- **Search Depth**: Advanced
- **Max Results**: 5 per query
- **Features**: Returns URLs, content snippets, and AI-generated answers

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Building for Production

```bash
npm run build
npm run start
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENROUTER_API_KEY` | OpenRouter API key (routes to Kimi K2 via Moonshot) | Yes |
| `TAVILY_API_KEY` | Tavily API key for web search | Yes |

## Metrics Tracked

- **Thinking Tokens**: Character count of reasoning content
- **Tool Calls**: Number of tool executions
- **Elapsed Time**: Real-time counter in seconds
- **Input Tokens**: Character count of input
- **Output Tokens**: Character count of generated content

## Customization

### Adding New Tools

1. Define the tool in `lib/tools/index.ts`:
   ```typescript
   export async function myNewTool(param: string): Promise<any> {
     // Implementation
   }
   ```

2. Add tool definition to `toolDefinitions` array

3. Add case to `executeTool` function

### Styling

- Edit `tailwind.config.ts` for theme customization
- Modify `app/globals.css` for global styles
- Update component styles in `app/page.tsx`

## Known Limitations

- Python code execution is simulated (for production, use sandboxed environment)
- PDF generation is simplified (word wrap and pagination need enhancement)
- Thinking token count is approximate (character-based, not true token count)

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues, questions, or suggestions, please open an issue on the GitHub repository.

## Acknowledgments

- Moonshot AI for the Kimi K2 Thinking model
- Tavily for web search capabilities
- Next.js team for the excellent framework
- Tailwind CSS for the utility-first CSS framework
