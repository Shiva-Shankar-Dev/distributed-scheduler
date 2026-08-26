# How to View and Export Architecture Diagrams

## Viewing the Diagrams

The architecture diagrams are written in **Mermaid** syntax, which is widely supported by modern tools.

### **Method 1: GitHub/GitLab (Recommended)**
1. Push the repository to GitHub or GitLab
2. Open `docs/ARCHITECTURE_DIAGRAMS.md`
3. Diagrams will render automatically ✅

### **Method 2: VS Code (If you have it installed)**
1. Install the "Markdown Preview Mermaid Support" extension
2. Open `docs/ARCHITECTURE_DIAGRAMS.md`
3. Click "Open Preview" (Ctrl+Shift+V)
4. Diagrams render in the preview pane ✅

### **Method 3: Online Mermaid Editor**
1. Visit https://mermaid.live/
2. Copy any diagram code block from `ARCHITECTURE_DIAGRAMS.md`
3. Paste into the editor
4. Diagram renders instantly ✅
5. Export as PNG/SVG using the toolbar

### **Method 4: Mermaid CLI (For PNG Export)**

```bash
# Install Mermaid CLI globally
npm install -g @mermaid-js/mermaid-cli

# Extract diagram to separate file
cat docs/ARCHITECTURE_DIAGRAMS.md | grep -A 100 "graph TB" > system-arch.mmd

# Generate PNG
mmdc -i system-arch.mmd -o diagrams/system-architecture.png -w 2400 -H 1800

# Generate SVG (scalable)
mmdc -i system-arch.mmd -o diagrams/system-architecture.svg
```

---

## Diagrams Included

### 1. **High-Level System Architecture**
- Complete system overview
- All components and their interactions
- Data flow visualization
- Perfect for presentations

### 2. **Component Architecture**
- Frontend component tree
- Backend controller structure
- API routing
- Great for developers

### 3. **Job Lifecycle State Machine**
- All job states (QUEUED → COMPLETED)
- State transitions
- Retry logic flow
- Essential for understanding job processing

### 4. **Database Schema (ER Diagram)**
- All 12 database tables
- Relationships and foreign keys
- Constraints and indexes
- Critical for database design evaluation

### 5. **Worker Execution Flow (Sequence)**
- Step-by-step worker behavior
- Database interactions
- Timing and sequence
- Shows concurrency handling

### 6. **Concurrency Control Mechanism**
- Atomic job claiming logic
- Transaction flow
- Race condition prevention
- Technical deep-dive

### 7. **Deployment Architecture**
- Production setup
- Load balancing
- Worker cluster
- Monitoring and backups

---

## Quick Export Commands

```bash
# Create diagrams directory
mkdir -p diagrams

# Export all diagrams as PNG (high quality)
mmdc -i docs/ARCHITECTURE_DIAGRAMS.md -o diagrams/all-diagrams.png -w 3000 -H 2400

# Or export as PDF
mmdc -i docs/ARCHITECTURE_DIAGRAMS.md -o diagrams/architecture.pdf
```

---

## For Evaluators

The diagrams are already in the repository at:
- **Source**: `/docs/ARCHITECTURE_DIAGRAMS.md`
- **Also**: `/docs/ARCHITECTURE.md` (original simple version)

**To view immediately:**
1. Open `docs/ARCHITECTURE_DIAGRAMS.md` in GitHub
2. All diagrams will render automatically
3. No installation needed ✅

**To present:**
1. Use https://mermaid.live/
2. Copy-paste any diagram
3. Export as PNG for slides

---

## Diagram Features

✅ **Comprehensive** - 7 different architectural views  
✅ **Professional** - Clean, color-coded, well-labeled  
✅ **Mermaid Syntax** - Industry standard, GitHub-native  
✅ **Exportable** - PNG, SVG, PDF via mermaid-cli  
✅ **Documented** - Key decisions explained  
✅ **Accurate** - Reflects actual implementation  

---

*Diagram export guide for Codity Queue project*
