const Database = require('better-sqlite3');
const crypto = require('crypto');
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs').promises;
const { exec } = require('child_process');
const { promisify } = require('util');
const cron = require('node-cron');

const execAsync = promisify(exec);

const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0' };

async function calculateFileHash(filePath) {
  const fs = require('fs');
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function gitExec(command, cwd) {
  return await execAsync(command, { cwd, env: gitEnv });
}

async function appendReservedFile(entry) {
  console.log(`[appendReservedFile] Entry:`, entry);
  try {
    const insert = db.prepare(`
      INSERT INTO reserved_files (name, path, version, reservedAt, hash)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET
        path = excluded.path,
        version = excluded.version,
        reservedAt = excluded.reservedAt,
        hash = excluded.hash,
        updated_at = CURRENT_TIMESTAMP
    `);
    
    insert.run(entry.name, entry.path, entry.version, entry.reservedAt, entry.hash);
    console.log(`[appendReservedFile] File saved to database:`, entry.name);
  } catch (err) {
    console.error(`[appendReservedFile] Error:`, err.message);
    throw err;
  }
}

const DB_PATH = path.join(app.getPath('userData'), 'legacy-migrator.db');
let db;

// Scheduler state
let schedulerTask = null;
let schedulerConfig = null;
let schedulerIsRunning = false;

function initializeDatabase() {
  db = new Database(DB_PATH);
  
  db.exec(`
    CREATE TABLE IF NOT EXISTS reserved_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      path TEXT NOT NULL,
      version INTEGER,
      reservedAt TEXT NOT NULL,
      hash TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_name ON reserved_files(name);
    CREATE INDEX IF NOT EXISTS idx_reservedAt ON reserved_files(reservedAt);
  `);
  
  console.log('[Database] Initialized at:', DB_PATH);
}

async function migrateFromJson() {
  try {
    const data = await fs.readFile(RESERVED_FILES_FILE, 'utf-8');
    const reserved = JSON.parse(data);
    
    if (Array.isArray(reserved) && reserved.length > 0) {
      console.log('[Migration] Found', reserved.length, 'entries in JSON');
      
      const insert = db.prepare(`
        INSERT OR IGNORE INTO reserved_files (name, path, version, reservedAt, hash)
        VALUES (?, ?, ?, ?, ?)
      `);
      
      const insertMany = db.transaction((entries) => {
        for (const entry of entries) {
          insert.run(entry.name, entry.path, entry.version, entry.reservedAt, entry.hash);
        }
      });
      
      insertMany(reserved);
      console.log('[Migration] Migrated', reserved.length, 'entries to SQLite');
      
      await fs.rename(RESERVED_FILES_FILE, RESERVED_FILES_FILE + '.backup');
      console.log('[Migration] JSON file backed up');
    }
  } catch (err) {
    console.log('[Migration] No JSON file or error:', err.message);
  }
}

const CONFIG_FILE = path.join(app.getPath('userData'), 'config.json');
const RESERVED_FILES_FILE = path.join(app.getPath('userData'), 'reserved-files.json');

let mainWindow;

function sendProgress(message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('progress-update', message);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');
}

app.whenReady().then(() => {
  initializeDatabase();
  migrateFromJson();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('select-directory', async () => {
  const { dialog } = require('electron');
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('scan-directory', async (event, directory, pattern) => {
  try {
    const files = await fs.readdir(directory, { withFileTypes: true });
    const versionedFiles = [];
    
    const versionRegex = new RegExp(`${pattern}\\d+`, 'i');
    
    for (const file of files) {
      if (file.isFile()) {
        const match = file.name.match(versionRegex);
        if (match) {
          const versionNumber = parseInt(match[0].replace(/\D/g, ''));
          const baseName = file.name.replace(match[0], '');
          
          versionedFiles.push({
            name: file.name,
            baseName: baseName,
            version: versionNumber,
            fullPath: path.join(directory, file.name)
          });
        }
      }
    }
    
    const grouped = {};
    versionedFiles.forEach(file => {
      if (!grouped[file.baseName]) {
        grouped[file.baseName] = [];
      }
      grouped[file.baseName].push(file);
    });
    
    Object.keys(grouped).forEach(key => {
      grouped[key].sort((a, b) => a.version - b.version);
    });
    
    return { success: true, grouped };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('migrate-to-git', async (event, directory, groupedFiles, createTags, gitRepoPath) => {
  try {
    const targetDir = gitRepoPath || directory;
    
    try {
      await fs.access(targetDir);
    } catch {
      await fs.mkdir(targetDir, { recursive: true });
    }
    
    const gitDir = path.join(targetDir, '.git');
    try {
      await fs.access(gitDir);
    } catch {
      await execAsync('git init', { cwd: targetDir });
      await execAsync('git branch -M main', { cwd: targetDir });
    }
    
    const results = [];
    
    for (const baseName of Object.keys(groupedFiles)) {
      const files = groupedFiles[baseName];
      
      for (const file of files) {
        const targetName = baseName;
        const targetPath = path.join(targetDir, targetName);
        
        await fs.copyFile(file.fullPath, targetPath);
        
        await execAsync('git add .', { cwd: targetDir });
        const commitMessage = `Version ${file.version} of ${baseName}`;
        await execAsync(`git commit --allow-empty -m "${commitMessage}"`, { cwd: targetDir });
        
        if (createTags) {
          const tagName = `${baseName.replace(/\.[^/.]+$/, '')}_V${file.version}`;
          await execAsync(`git tag ${tagName}`, { cwd: targetDir });
        }
        
        results.push({
          file: file.name,
          version: file.version,
          status: 'migrated'
        });
      }
    }
    
    return { success: true, results };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('generate-test-structure', async (event, directory, fileName, versionCount, pattern) => {
  try {
    let content = '';
    
    for (let i = 1; i <= versionCount; i++) {
      const versionedFileName = `${fileName}${pattern}${i}.txt`;
      const versionedFilePath = path.join(directory, versionedFileName);
      
      content += `Linha ${i}: Conteúdo adicionado na versão ${i}\n`;
      await fs.writeFile(versionedFilePath, content);
    }
    
    return { 
      success: true, 
      message: `Estrutura gerada: ${versionCount} versões de ${fileName} em ${directory}` 
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('list-loose-files', async (event, directory, page = 1, pageSize = 50, search = '') => {
  try {
    let reservedNames = new Set();
    try {
      const stmt = db.prepare('SELECT name FROM reserved_files');
      const rows = stmt.all();
      rows.forEach(r => reservedNames.add(r.name));
    } catch {
      // No reserved files yet
    }

    const files = await fs.readdir(directory, { withFileTypes: true });
    const looseFiles = [];
    
    for (const file of files) {
      if (file.isFile()) {
        if (reservedNames.has(file.name)) continue;
        const hasExtension = path.extname(file.name).length > 0;
        const hasVersionPattern = /[_-][Vv]\d+/.test(file.name);
        
        if (!hasExtension && !hasVersionPattern) {
          looseFiles.push({
            name: file.name,
            path: path.join(directory, file.name),
            size: (await fs.stat(path.join(directory, file.name))).size
          });
        }
      }
    }
    
    let filtered = looseFiles;
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = looseFiles.filter(f => f.name.toLowerCase().includes(searchLower));
    }
    
    filtered.sort((a, b) => a.name.localeCompare(b.name));
    
    const total = filtered.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;
    const paginated = filtered.slice(startIndex, startIndex + pageSize);
    
    return { success: true, files: paginated, total, totalPages, currentPage: page };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('list-reserved-files', async (event, page = 1, pageSize = 50, search = '') => {
  try {
    let query = 'SELECT * FROM reserved_files';
    let params = [];
    
    if (search) {
      query += ' WHERE name LIKE ?';
      params.push(`%${search}%`);
    }
    
    query += ' ORDER BY name';
    
    const stmt = db.prepare(query);
    const rows = stmt.all(...params);
    
    const reservedWithStatus = await Promise.all(rows.map(async (r) => {
      try {
        const stats = await fs.stat(r.path);
        const currentHash = await calculateFileHash(r.path);
        const isModified = r.hash ? (currentHash !== r.hash) : false;
        return { ...r, isModified, size: stats.size };
      } catch {
        return { ...r, isModified: false, size: 0 };
      }
    }));
    
    const total = reservedWithStatus.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;
    const paginated = reservedWithStatus.slice(startIndex, startIndex + pageSize);
    
    return { success: true, files: paginated, total, totalPages, currentPage: page };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('commit-reserved-file', async (event, fileName, fontesDirectory, versionDirectory, gitRepoPath, pattern) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] commit-reserved-file START: ${fileName}`);
  sendProgress(`[${timestamp}] Iniciando commit: ${fileName}`);
  try {
    const sourcePath = path.join(fontesDirectory, fileName);
    // Remove extension to get baseName for version matching
    const baseName = fileName.replace(/\.[^/.]+$/, '');
    const ext = path.extname(fileName);
    const tagPattern = pattern || '_V';

    const files = await fs.readdir(versionDirectory, { withFileTypes: true });
    const versionedFiles = [];
    
    for (const file of files) {
      if (file.isFile()) {
        // Remove extension before checking version pattern
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        const versionMatch = nameWithoutExt.match(new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[_-]?[Vv](\\d+)$`));
        if (versionMatch) {
          versionedFiles.push(parseInt(versionMatch[1]));
        }
      }
    }
    
    const maxVersion = versionedFiles.length > 0 ? Math.max(...versionedFiles) : 0;
    const newVersion = maxVersion + 1;
    // Add extension when creating new version file
    const newFileName = `${baseName}${tagPattern}${newVersion}${ext}`;
    const targetPath = path.join(versionDirectory, newFileName);

    console.log(`[${timestamp}] commit-reserved-file: maxVersion=${maxVersion}, newVersion=${newVersion}`);
    sendProgress(`[${timestamp}] Versão máxima: ${maxVersion}, Nova versão: ${newVersion}`);

    await fs.copyFile(sourcePath, targetPath);
    console.log(`[${timestamp}] commit-reserved-file: Copied to ${targetPath}`);
    sendProgress(`[${timestamp}] Arquivo copiado para versões: ${newFileName}`);

    if (gitRepoPath && gitRepoPath.trim()) {
      const repoPath = gitRepoPath.trim();
      console.log(`[${timestamp}] commit-reserved-file: Committing to Git`);
      sendProgress(`[${timestamp}] Commitando no Git...`);

      try {
        await fs.access(repoPath);
      } catch {
        console.log(`[${timestamp}] commit-reserved-file: Creating Git directory`);
        sendProgress(`[${timestamp}] Criando diretório Git...`);
        await fs.mkdir(repoPath, { recursive: true });
      }

      const gitDir = path.join(repoPath, '.git');
      try {
        await fs.access(gitDir);
      } catch {
        console.log(`[${timestamp}] commit-reserved-file: Initializing Git repo`);
        sendProgress(`[${timestamp}] Inicializando repositório Git...`);
        await execAsync('git init', { cwd: repoPath });
        await execAsync('git branch -M main', { cwd: repoPath });
      }

      const gitTargetPath = path.join(repoPath, baseName);
      await fs.copyFile(sourcePath, gitTargetPath);

      await execAsync('git add .', { cwd: repoPath });
      const commitMessage = `Version ${newVersion} of ${baseName}`;
      await execAsync(`git commit --allow-empty -m "${commitMessage}"`, { cwd: repoPath });

      const tagName = `${baseName.replace(/\.[^/.]+$/, '')}${tagPattern}${newVersion}`;
      try {
        await execAsync(`git tag ${tagName}`, { cwd: repoPath });
      } catch (tagErr) {
        console.log(`[${timestamp}] commit-reserved-file: Tag already exists, deleting and recreating`);
        sendProgress(`[${timestamp}] Tag já existe, deletando e recriando...`);
        await execAsync(`git tag -d ${tagName}`, { cwd: repoPath }).catch(() => {});
        await execAsync(`git tag ${tagName}`, { cwd: repoPath });
      }

      console.log(`[${timestamp}] commit-reserved-file: Git commit and tag created`);
      sendProgress(`[${timestamp}] Commit e tag criados no Git: ${tagName}`);
    }

    // Remove the file from reserved files after commit
    const deleteStmt = db.prepare('DELETE FROM reserved_files WHERE name = ?');
    deleteStmt.run(fileName);
    console.log(`[${timestamp}] commit-reserved-file: Removed file from reserved files: ${fileName}`);

    // Delete the physical file from fontes directory
    try {
      await fs.unlink(sourcePath);
      console.log(`[${timestamp}] commit-reserved-file: Deleted file from fontes: ${sourcePath}`);
    } catch (unlinkErr) {
      console.log(`[${timestamp}] commit-reserved-file: Could not delete file from fontes: ${unlinkErr.message}`);
    }

    return { success: true, message: `Arquivo commitado: ${newFileName} (V${newVersion})`, newVersion, newFileName };
  } catch (error) {
    console.error(`[${timestamp}] commit-reserved-file ERROR:`, error);
    sendProgress(`[${timestamp}] ERRO: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('list-versioned-files', async (event, directory, page = 1, pageSize = 50, search = '') => {
  try {
    const files = await fs.readdir(directory, { withFileTypes: true });
    const versionedFiles = [];
    
    for (const file of files) {
      if (file.isFile()) {
        // Remove extension before checking version pattern
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        const versionMatch = nameWithoutExt.match(/(.+?)[_-]?[Vv](\d+)$/);
        
        if (versionMatch) {
          const baseName = versionMatch[1];
          const version = parseInt(versionMatch[2]);
          const stats = await fs.stat(path.join(directory, file.name));
          
          versionedFiles.push({
            name: file.name,
            baseName: baseName,
            version: version,
            path: path.join(directory, file.name),
            size: stats.size,
            modified: stats.mtime
          });
        }
      }
    }
    
    const grouped = {};
    versionedFiles.forEach(file => {
      if (!grouped[file.baseName] || file.version > grouped[file.baseName].version) {
        grouped[file.baseName] = file;
      }
    });
    
    const latestVersions = Object.values(grouped);
    
    let filtered = latestVersions;
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = latestVersions.filter(f => 
        f.name.toLowerCase().includes(searchLower) || 
        f.baseName.toLowerCase().includes(searchLower)
      );
    }
    
    filtered.sort((a, b) => a.baseName.localeCompare(b.baseName));
    
    const total = filtered.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;
    const paginated = filtered.slice(startIndex, startIndex + pageSize);
    
    return { success: true, files: paginated, total, totalPages, currentPage: page };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-file-versions', async (event, directory, baseName) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] get-file-versions START: directory=${directory}, baseName=${baseName}`);
  try {
    const files = await fs.readdir(directory, { withFileTypes: true });
    console.log(`[${timestamp}] get-file-versions: found ${files.length} files in directory`);
    const versionedFiles = [];

    for (const file of files) {
      if (file.isFile()) {
        console.log(`[${timestamp}] get-file-versions: checking file: ${file.name}`);
        // Remove extension before checking version pattern
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        const versionMatch = nameWithoutExt.match(new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[_-]?[Vv](\\d+)$`));
        console.log(`[${timestamp}] get-file-versions: file ${file.name} (without ext: ${nameWithoutExt}) match:`, versionMatch);

        if (versionMatch) {
          const version = parseInt(versionMatch[1]);
          const stats = await fs.stat(path.join(directory, file.name));

          versionedFiles.push({
            name: file.name,
            baseName: baseName,
            version: version,
            path: path.join(directory, file.name),
            size: stats.size,
            modified: stats.mtime
          });
        }
      }
    }

    versionedFiles.sort((a, b) => a.version - b.version);
    console.log(`[${timestamp}] get-file-versions: returning ${versionedFiles.length} versioned files`);

    return { success: true, files: versionedFiles };
  } catch (error) {
    console.error(`[${timestamp}] get-file-versions ERROR:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('reserve-file', async (event, versionFilePath, fontesDirectory, gitRepoPath, pattern) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] reserve-file START: ${versionFilePath}`);
  sendProgress(`[${timestamp}] Iniciando reserva: ${versionFilePath}`);
  try {
    const fileName = path.basename(versionFilePath);
    // Remove extension before extracting version
    const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
    const baseName = nameWithoutExt.replace(/[_-][Vv]\d+$/, '');
    const versionMatch = nameWithoutExt.match(/[Vv](\d+)$/);
    const version = versionMatch ? parseInt(versionMatch[1]) : 1;
    const tagPattern = pattern || '_V';

    console.log(`[${timestamp}] reserve-file: fileName=${fileName}, baseName=${baseName}, version=${version}, pattern=${tagPattern}`);
    sendProgress(`[${timestamp}] Arquivo: ${fileName}, Versão: ${version}`);

    if (gitRepoPath && gitRepoPath.trim()) {
      const repoPath = gitRepoPath.trim();
      console.log(`[${timestamp}] reserve-file: Checking Git repo at ${repoPath}`);
      sendProgress(`[${timestamp}] Verificando repositório Git...`);

      const gitDir = path.join(repoPath, '.git');
      let gitExists = false;
      try {
        await fs.access(gitDir);
        console.log(`[${timestamp}] reserve-file: Git repo exists`);
        sendProgress(`[${timestamp}] Repositório Git encontrado`);
        gitExists = true;
      } catch {
        console.log(`[${timestamp}] reserve-file: Git repo does not exist, will create`);
        sendProgress(`[${timestamp}] Repositório Git não existe, será criado`);
      }

      if (!gitExists) {
        try {
          await fs.access(repoPath);
        } catch {
          console.log(`[${timestamp}] reserve-file: Creating Git directory`);
          sendProgress(`[${timestamp}] Criando diretório Git...`);
          await fs.mkdir(repoPath, { recursive: true });
        }
        console.log(`[${timestamp}] reserve-file: Initializing Git repo`);
        sendProgress(`[${timestamp}] Inicializando repositório Git...`);
        await execAsync('git init', { cwd: repoPath });
        await execAsync('git branch -M main', { cwd: repoPath });
        gitExists = true;
      }

      try {
        const { stdout: remoteOutput } = await execAsync('git remote -v', { cwd: repoPath });
        if (remoteOutput.trim().length > 0) {
          console.log(`[${timestamp}] reserve-file: Remote found, fetching`);
          sendProgress(`[${timestamp}] Remoto encontrado, fazendo fetch...`);
          await execAsync('git fetch', { cwd: repoPath });
          console.log(`[${timestamp}] reserve-file: Fetch completed`);
          sendProgress(`[${timestamp}] Fetch concluído`);
        }
      } catch (err) {
        console.log(`[${timestamp}] reserve-file: No remote or fetch failed: ${err.message}`);
        sendProgress(`[${timestamp}] Sem remoto ou fetch falhou: ${err.message}`);
      }

      const baseNameWithoutExt = baseName.replace(/\.[^/.]+$/, '');
      const tagName = `${baseNameWithoutExt}${tagPattern}${version}`;
      console.log(`[${timestamp}] reserve-file: Checking if tag exists: ${tagName}`);
      sendProgress(`[${timestamp}] Verificando se tag existe: ${tagName}`);
      const { stdout: gitTags } = await execAsync('git tag -l', { cwd: repoPath });
      const tagExists = gitTags.split('\n').includes(tagName);
      console.log(`[${timestamp}] reserve-file: Tag exists: ${tagExists}`);
      sendProgress(`[${timestamp}] Tag existe: ${tagExists ? 'Sim' : 'Não'}`);

      if (tagExists) {
        console.log(`[${timestamp}] reserve-file: File exists in Git, checking out tag`);
        sendProgress(`[${timestamp}] Arquivo existe no Git, fazendo checkout da tag...`);
        await execAsync(`git checkout ${tagName}`, { cwd: repoPath });
        // Keep the original extension when copying from Git to fontes
        const ext = path.extname(fileName);
        const gitSourcePath = path.join(repoPath, baseName);
        const targetPath = path.join(fontesDirectory, baseName + ext);
        await fs.copyFile(gitSourcePath, targetPath);
        await execAsync('git checkout main', { cwd: repoPath });
        console.log(`[${timestamp}] reserve-file: Successfully reserved from Git`);
        sendProgress(`[${timestamp}] Arquivo reservado do Git com sucesso`);
        const fileHash = await calculateFileHash(targetPath);
        await appendReservedFile({ name: baseName + ext, path: targetPath, version, reservedAt: timestamp, hash: fileHash });
        return { success: true, message: `Arquivo reservado do Git: ${baseName + ext} (tag ${tagName})` };
      }
    }

    console.log(`[${timestamp}] reserve-file: File not in Git, copying from fontes`);
    sendProgress(`[${timestamp}] Arquivo não está no Git, copiando do local...`);
    // Keep the original extension when copying to fontes
    const ext = path.extname(fileName);
    const targetPath = path.join(fontesDirectory, baseName + ext);
    await fs.copyFile(versionFilePath, targetPath);

    if (gitRepoPath && gitRepoPath.trim()) {
      const repoPath = gitRepoPath.trim();
      console.log(`[${timestamp}] reserve-file: Committing to Git`);
      sendProgress(`[${timestamp}] Commitando no Git...`);

      try {
        await fs.access(repoPath);
      } catch {
        console.log(`[${timestamp}] reserve-file: Creating Git directory`);
        sendProgress(`[${timestamp}] Criando diretório Git...`);
        await fs.mkdir(repoPath, { recursive: true });
      }

      const gitDir = path.join(repoPath, '.git');
      try {
        await fs.access(gitDir);
      } catch {
        console.log(`[${timestamp}] reserve-file: Initializing Git repo`);
        sendProgress(`[${timestamp}] Inicializando repositório Git...`);
        await execAsync('git init', { cwd: repoPath });
        await execAsync('git branch -M main', { cwd: repoPath });
      }

      const gitTargetPath = path.join(repoPath, baseName);
      await fs.copyFile(targetPath, gitTargetPath);

      const { stdout: gitLsFiles } = await execAsync(`git ls-files ${baseName}`, { cwd: repoPath });
      const fileExistsInGit = gitLsFiles.trim().length > 0;
      console.log(`[${timestamp}] reserve-file: File exists in main: ${fileExistsInGit}`);
      sendProgress(`[${timestamp}] Arquivo existe na main: ${fileExistsInGit ? 'Sim' : 'Não'}`);

      if (!fileExistsInGit) {
        console.log(`[${timestamp}] reserve-file: File not in main, committing and tagging`);
        sendProgress(`[${timestamp}] Arquivo não está na main, commitando e criando tag...`);
        await execAsync('git add .', { cwd: repoPath });
        const commitMessage = `Version ${version} of ${baseName}`;
        await execAsync(`git commit --allow-empty -m "${commitMessage}"`, { cwd: repoPath });

        const tagName = `${baseName.replace(/\.[^/.]+$/, '')}${tagPattern}${version}`;
        try {
          await execAsync(`git tag ${tagName}`, { cwd: repoPath });
        } catch (tagErr) {
          console.log(`[${timestamp}] reserve-file: Tag already exists, deleting and recreating`);
          sendProgress(`[${timestamp}] Tag já existe, deletando e recriando...`);
          await execAsync(`git tag -d ${tagName}`, { cwd: repoPath }).catch(() => {});
          await execAsync(`git tag ${tagName}`, { cwd: repoPath });
        }

        return { success: true, message: `Arquivo reservado e commitado no Git: ${baseName + ext} (V${version})` };
      } else {
        console.log(`[${timestamp}] reserve-file: File already in main, no Git update`);
        sendProgress(`[${timestamp}] Arquivo já existe na main, sem atualização Git`);
        const fileHash = await calculateFileHash(targetPath);
        await appendReservedFile({ name: baseName + ext, path: targetPath, version, reservedAt: timestamp, hash: fileHash });
        return { success: true, message: `Arquivo reservado: ${baseName + ext} (já existe na main)` };
      }
    }

    console.log(`[${timestamp}] reserve-file: No Git repo configured, just copied to fontes`);
    sendProgress(`[${timestamp}] Sem repositório Git configurado, arquivo copiado do local`);
    const fileHash = await calculateFileHash(targetPath);
    await appendReservedFile({ name: baseName + ext, path: targetPath, version, reservedAt: timestamp, hash: fileHash });
    return { success: true, message: `Arquivo reservado: ${baseName + ext}` };
  } catch (error) {
    console.error(`[${timestamp}] reserve-file ERROR:`, error);
    sendProgress(`[${timestamp}] ERRO: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('download-file', async (event, versionFilePath, fontesDirectory, gitRepoPath, pattern) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] download-file START: ${versionFilePath}`);
  sendProgress(`[${timestamp}] Iniciando download: ${versionFilePath}`);
  try {
    const fileName = path.basename(versionFilePath);
    const baseName = fileName.replace(/[_-][Vv]\d+$/, '');
    const versionMatch = fileName.match(/[Vv](\d+)$/);
    const version = versionMatch ? parseInt(versionMatch[1]) : 1;
    const tagPattern = pattern || '_V';

    console.log(`[${timestamp}] download-file: fileName=${fileName}, baseName=${baseName}, version=${version}, pattern=${tagPattern}`);
    sendProgress(`[${timestamp}] Arquivo: ${fileName}, Versão: ${version}`);

    if (gitRepoPath && gitRepoPath.trim()) {
      const repoPath = gitRepoPath.trim();
      console.log(`[${timestamp}] download-file: Checking Git repo at ${repoPath}`);
      sendProgress(`[${timestamp}] Verificando repositório Git...`);

      const gitDir = path.join(repoPath, '.git');
      let gitExists = false;
      try {
        await fs.access(gitDir);
        console.log(`[${timestamp}] download-file: Git repo exists`);
        sendProgress(`[${timestamp}] Repositório Git encontrado`);
        gitExists = true;
      } catch {
        console.log(`[${timestamp}] download-file: Git repo does not exist, will create`);
        sendProgress(`[${timestamp}] Repositório Git não existe, será criado`);
      }

      if (!gitExists) {
        try {
          await fs.access(repoPath);
        } catch {
          console.log(`[${timestamp}] download-file: Creating Git directory`);
          sendProgress(`[${timestamp}] Criando diretório Git...`);
          await fs.mkdir(repoPath, { recursive: true });
        }
        console.log(`[${timestamp}] download-file: Initializing Git repo`);
        sendProgress(`[${timestamp}] Inicializando repositório Git...`);
        await execAsync('git init', { cwd: repoPath });
        await execAsync('git branch -M main', { cwd: repoPath });
        gitExists = true;
      }

      try {
        const { stdout: remoteOutput } = await execAsync('git remote -v', { cwd: repoPath });
        if (remoteOutput.trim().length > 0) {
          console.log(`[${timestamp}] download-file: Remote found, fetching`);
          sendProgress(`[${timestamp}] Remoto encontrado, fazendo fetch...`);
          await execAsync('git fetch', { cwd: repoPath });
          console.log(`[${timestamp}] download-file: Fetch completed`);
          sendProgress(`[${timestamp}] Fetch concluído`);
        }
      } catch (err) {
        console.log(`[${timestamp}] download-file: No remote or fetch failed: ${err.message}`);
        sendProgress(`[${timestamp}] Sem remoto ou fetch falhou: ${err.message}`);
      }

      const baseNameWithoutExt = baseName.replace(/\.[^/.]+$/, '');
      const tagName = `${baseNameWithoutExt}${tagPattern}${version}`;
      console.log(`[${timestamp}] download-file: Checking if tag exists: ${tagName}`);
      sendProgress(`[${timestamp}] Verificando se tag existe: ${tagName}`);
      const { stdout: gitTags } = await execAsync('git tag -l', { cwd: repoPath });
      const tagExists = gitTags.split('\n').includes(tagName);
      console.log(`[${timestamp}] download-file: Tag exists: ${tagExists}`);
      sendProgress(`[${timestamp}] Tag existe: ${tagExists ? 'Sim' : 'Não'}`);

      if (tagExists) {
        console.log(`[${timestamp}] download-file: File exists in Git, checking out tag`);
        sendProgress(`[${timestamp}] Arquivo existe no Git, fazendo checkout da tag...`);
        await execAsync(`git checkout ${tagName}`, { cwd: repoPath });
        const gitSourcePath = path.join(repoPath, baseName);
        const targetPath = path.join(fontesDirectory, fileName);
        await fs.copyFile(gitSourcePath, targetPath);
        await execAsync('git checkout main', { cwd: repoPath });
        console.log(`[${timestamp}] download-file: Successfully downloaded from Git`);
        sendProgress(`[${timestamp}] Arquivo baixado do Git com sucesso`);
        return { success: true, message: `Arquivo baixado do Git: ${fileName} (tag ${tagName})` };
      }
    }

    console.log(`[${timestamp}] download-file: File not in Git, copying from fontes`);
    sendProgress(`[${timestamp}] Arquivo não está no Git, copiando do local...`);
    const targetPath = path.join(fontesDirectory, fileName);
    await fs.copyFile(versionFilePath, targetPath);

    if (gitRepoPath && gitRepoPath.trim()) {
      const repoPath = gitRepoPath.trim();
      console.log(`[${timestamp}] download-file: Committing to Git`);
      sendProgress(`[${timestamp}] Commitando no Git...`);

      try {
        await fs.access(repoPath);
      } catch {
        console.log(`[${timestamp}] download-file: Creating Git directory`);
        sendProgress(`[${timestamp}] Criando diretório Git...`);
        await fs.mkdir(repoPath, { recursive: true });
      }

      const gitDir = path.join(repoPath, '.git');
      try {
        await fs.access(gitDir);
      } catch {
        console.log(`[${timestamp}] download-file: Initializing Git repo`);
        sendProgress(`[${timestamp}] Inicializando repositório Git...`);
        await execAsync('git init', { cwd: repoPath });
        await execAsync('git branch -M main', { cwd: repoPath });
      }

      const gitTargetPath = path.join(repoPath, baseName);
      await fs.copyFile(versionFilePath, gitTargetPath);

      const baseNameWithoutExt = baseName.replace(/\.[^/.]+$/, '');
      const { stdout: gitTags } = await execAsync('git tag -l', { cwd: repoPath });
      const existingTags = gitTags.split('\n').filter(t => t.trim().startsWith(baseNameWithoutExt));

      const existingVersions = existingTags.map(tag => {
        const match = tag.match(new RegExp(`${tagPattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`));
        return match ? parseInt(match[1]) : 0;
      });

      const maxVersion = Math.max(...existingVersions, 0);
      console.log(`[${timestamp}] download-file: maxVersion=${maxVersion}, currentVersion=${version}`);
      sendProgress(`[${timestamp}] Versão máxima: ${maxVersion}, Versão atual: ${version}`);

      const tagName = `${baseNameWithoutExt}${tagPattern}${version}`;
      const tagExists = existingTags.includes(tagName);

      if (!tagExists) {
        if (version > maxVersion) {
          console.log(`[${timestamp}] download-file: Version is greater, updating main`);
          sendProgress(`[${timestamp}] Versão é maior, atualizando main...`);
          await execAsync('git add .', { cwd: repoPath });
          const commitMessage = `Version ${version} of ${baseName}`;
          await execAsync(`git commit --allow-empty -m "${commitMessage}"`, { cwd: repoPath });

          try {
            await execAsync(`git tag ${tagName}`, { cwd: repoPath });
          } catch (tagErr) {
            console.log(`[${timestamp}] download-file: Tag already exists, deleting and recreating`);
            sendProgress(`[${timestamp}] Tag já existe, deletando e recriando...`);
            await execAsync(`git tag -d ${tagName}`, { cwd: repoPath }).catch(() => {});
            await execAsync(`git tag ${tagName}`, { cwd: repoPath });
          }

          return { success: true, message: `Arquivo baixado e commitado no Git: ${fileName} (V${version})` };
        } else {
          console.log(`[${timestamp}] download-file: Version is smaller, creating tag but keeping main`);
          sendProgress(`[${timestamp}] Versão é menor, criando tag mas mantendo main...`);
          await execAsync('git add .', { cwd: repoPath });
          const commitMessage = `Version ${version} of ${baseName}`;
          await execAsync(`git commit --allow-empty -m "${commitMessage}"`, { cwd: repoPath });

          try {
            await execAsync(`git tag ${tagName}`, { cwd: repoPath });
          } catch (tagErr) {
            console.log(`[${timestamp}] download-file: Tag already exists, deleting and recreating`);
            sendProgress(`[${timestamp}] Tag já existe, deletando e recriando...`);
            await execAsync(`git tag -d ${tagName}`, { cwd: repoPath }).catch(() => {});
            await execAsync(`git tag ${tagName}`, { cwd: repoPath });
          }

          await execAsync('git reset --hard HEAD~1', { cwd: repoPath });

          return { success: true, message: `Arquivo baixado: ${fileName} (tag V${version} criada, main mantida em V${maxVersion})` };
        }
      } else {
        console.log(`[${timestamp}] download-file: Tag already exists`);
        sendProgress(`[${timestamp}] Tag já existe`);
        return { success: true, message: `Arquivo baixado: ${fileName} (tag já existe no Git)` };
      }
    }

    console.log(`[${timestamp}] download-file: No Git repo configured, just copied to fontes`);
    sendProgress(`[${timestamp}] Sem repositório Git configurado, arquivo copiado do local`);
    return { success: true, message: `Arquivo baixado: ${fileName}` };
  } catch (error) {
    console.error(`[${timestamp}] download-file ERROR:`, error);
    sendProgress(`[${timestamp}] ERRO: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('migrate-all-to-git', async (event, directory, groupedFiles, createTags, gitRepoPath, pattern) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] migrate-all-to-git START`);
  sendProgress(`[${timestamp}] Iniciando All Git...`);
  try {
    const targetDir = gitRepoPath || directory;
    const tagPattern = pattern || '_V';

    try {
      await fs.access(targetDir);
    } catch {
      console.log(`[${timestamp}] migrate-all-to-git: Creating Git directory`);
      sendProgress(`[${timestamp}] Criando diretório Git...`);
      await fs.mkdir(targetDir, { recursive: true });
    }

    const gitDir = path.join(targetDir, '.git');
    try {
      await fs.access(gitDir);
      console.log(`[${timestamp}] migrate-all-to-git: Git repo exists`);
      sendProgress(`[${timestamp}] Repositório Git encontrado`);
    } catch {
      console.log(`[${timestamp}] migrate-all-to-git: Initializing Git repo`);
      sendProgress(`[${timestamp}] Inicializando repositório Git...`);
      await gitExec('git init', targetDir);
      await gitExec('git branch -M main', targetDir);
      await gitExec('git config user.name "Legacy Version Migrator"', targetDir);
      await gitExec('git config user.email "migrator@legacy.local"', targetDir);
      await gitExec('git config commit.gpgSign false', targetDir);
    }

    const results = [];

    for (const baseName of Object.keys(groupedFiles)) {
      const files = groupedFiles[baseName];
      console.log(`[${timestamp}] migrate-all-to-git: Processing ${baseName} (${files.length} versions)`);
      sendProgress(`[${timestamp}] Processando ${baseName} (${files.length} versões)`);

      for (const file of files) {
        const targetName = baseName;
        const targetPath = path.join(targetDir, targetName);

        await fs.copyFile(file.fullPath, targetPath);

        await gitExec('git add .', targetDir);
        const commitMessage = `Version ${file.version} of ${baseName}`;
        await gitExec(`git commit --no-gpg-sign --allow-empty -m "${commitMessage}"`, targetDir);

        if (createTags) {
          const tagName = `${baseName.replace(/\.[^/.]+$/, '')}${tagPattern}${file.version}`;
          try {
            await gitExec(`git tag ${tagName}`, targetDir);
          } catch (tagErr) {
            console.log(`[${timestamp}] migrate-all-to-git: Tag already exists, deleting and recreating`);
            sendProgress(`[${timestamp}] Tag ${tagName} já existe, deletando e recriando...`);
            await gitExec(`git tag -d ${tagName}`, targetDir).catch(() => {});
            await gitExec(`git tag ${tagName}`, targetDir);
          }
        }

        sendProgress(`[${timestamp}] Versão ${file.version} de ${files.length} migrada: ${file.name}`);
        results.push({
          file: file.name,
          version: file.version,
          status: 'migrated'
        });
      }
    }

    console.log(`[${timestamp}] migrate-all-to-git: Completed ${results.length} migrations`);
    sendProgress(`[${timestamp}] Concluído: ${results.length} versões migradas`);
    return { success: true, results };
  } catch (error) {
    console.error(`[${timestamp}] migrate-all-to-git ERROR:`, error);
    sendProgress(`[${timestamp}] ERRO: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('save-config', async (event, config) => {
  try {
    await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2));
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('load-config', async () => {
  try {
    const data = await fs.readFile(CONFIG_FILE, 'utf-8');
    return { success: true, config: JSON.parse(data) };
  } catch (error) {
    return { success: true, config: {} };
  }
});

ipcMain.handle('list-git-versions', async (event, gitRepoPath) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] list-git-versions START: ${gitRepoPath}`);
  try {
    if (!gitRepoPath) {
      console.log(`[${timestamp}] list-git-versions: No gitRepoPath provided`);
      return { success: false, error: 'Caminho do repositório Git não informado' };
    }

    try {
      await fs.access(gitRepoPath);
      console.log(`[${timestamp}] list-git-versions: Directory exists`);
    } catch {
      console.log(`[${timestamp}] list-git-versions: Directory does not exist`);
      return { success: false, error: 'Diretório do repositório não existe' };
    }

    const gitDir = path.join(gitRepoPath, '.git');
    try {
      await fs.access(gitDir);
      console.log(`[${timestamp}] list-git-versions: Git repo is valid`);
    } catch {
      console.log(`[${timestamp}] list-git-versions: Not a valid Git repo`);
      return { success: false, error: 'Não é um repositório Git válido' };
    }

    const { stdout: lsFilesOutput } = await execAsync('git ls-files', { cwd: gitRepoPath });
    const files = lsFilesOutput.split('\n').filter(line => line.trim()).map(fileName => {
      return { name: fileName };
    });
    console.log(`[${timestamp}] list-git-versions: Found ${files.length} files in main`);

    return { success: true, files };
  } catch (error) {
    console.error(`[${timestamp}] list-git-versions ERROR:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-file-tags', async (event, gitRepoPath, fileName) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] get-file-tags START: ${fileName}`);
  try {
    if (!gitRepoPath) {
      console.log(`[${timestamp}] get-file-tags: No gitRepoPath provided`);
      return { success: false, error: 'Caminho do repositório Git não informado' };
    }

    const { stdout: tagsOutput } = await execAsync('git tag -l', { cwd: gitRepoPath });
    const allTags = tagsOutput.split('\n').filter(line => line.trim());

    const baseName = fileName.replace(/\.[^/.]+$/, '');
    const fileTags = allTags.filter(tag => tag.startsWith(baseName)).map(tagName => {
      return { name: tagName };
    });
    console.log(`[${timestamp}] get-file-tags: Found ${fileTags.length} tags for file`);

    let currentTag = null;
    try {
      const { stdout: describeOutput } = await execAsync('git describe --tags --abbrev=0', { cwd: gitRepoPath });
      currentTag = describeOutput.trim();
      console.log(`[${timestamp}] get-file-tags: Current tag on main: ${currentTag}`);
    } catch {
      console.log(`[${timestamp}] get-file-tags: No tag on current commit`);
    }

    return { success: true, tags: fileTags, currentTag };
  } catch (error) {
    console.error(`[${timestamp}] get-file-tags ERROR:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-file-commits', async (event, gitRepoPath, fileName) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] get-file-commits START: ${fileName}`);
  try {
    if (!gitRepoPath) {
      console.log(`[${timestamp}] get-file-commits: No gitRepoPath provided`);
      return { success: false, error: 'Caminho do repositório Git não informado' };
    }

    const { stdout: commitsOutput } = await execAsync(`git log --pretty=format:"%H|%s|%ci" --reverse -- ${fileName}`, { cwd: gitRepoPath });
    const commits = commitsOutput.split('\n').filter(line => line.trim()).map(line => {
      const [hash, message, date] = line.split('|');
      return { hash, message, date };
    });
    console.log(`[${timestamp}] get-file-commits: Found ${commits.length} commits for file`);

    return { success: true, commits };
  } catch (error) {
    console.error(`[${timestamp}] get-file-commits ERROR:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('check-file-in-git', async (event, gitRepoPath, fileName, version, pattern) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] check-file-in-git START: ${fileName}, version=${version}`);
  try {
    if (!gitRepoPath) {
      console.log(`[${timestamp}] check-file-in-git: No gitRepoPath provided`);
      return { success: false, error: 'Caminho do repositório Git não informado' };
    }

    const gitDir = path.join(gitRepoPath, '.git');
    try {
      await fs.access(gitDir);
      console.log(`[${timestamp}] check-file-in-git: Git repo exists`);
    } catch {
      console.log(`[${timestamp}] check-file-in-git: Git repo does not exist`);
      return { success: true, inGit: false };
    }

    const baseName = fileName.replace(/[_-][Vv]\d+$/, '');
    const baseNameWithoutExt = baseName.replace(/\.[^/.]+$/, '');
    const tagPattern = pattern || '_V';

    const tagName = `${baseNameWithoutExt}${tagPattern}${version}`;
    const { stdout: gitTags } = await execAsync('git tag -l', { cwd: gitRepoPath });
    const tagExists = gitTags.split('\n').includes(tagName);
    console.log(`[${timestamp}] check-file-in-git: Tag ${tagName} exists: ${tagExists}`);

    return { success: true, inGit: tagExists, tagName };
  } catch (error) {
    console.error(`[${timestamp}] check-file-in-git ERROR:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('clear-database', async () => {
  try {
    db.exec('DELETE FROM reserved_files');
    console.log('[Database] Cleared all reserved files');
    return { success: true, message: 'Banco SQLite limpo com sucesso' };
  } catch (error) {
    console.error('[Database] Error clearing database:', error);
    return { success: false, error: error.message };
  }
});

// ==================== Scheduler (Cron) ====================

function nextCronDates(cronExpression, count = 5) {
  try {
    const task = cron.schedule(cronExpression, () => {}, { scheduled: false });
    const dates = [];
    let now = new Date();
    for (let i = 0; i < count; i++) {
      now = new Date(now.getTime() + 1000);
      const next = task.next().toDate();
      dates.push(next);
      now = next;
    }
    return { success: true, dates };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

function validateCronExpression(cronExpression) {
  try {
    cron.validate(cronExpression);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

function schedulerLog(message) {
  console.log(message);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('scheduler-log', message);
  }
}

async function runSyncLegacy(config) {
  const timestamp = new Date().toISOString();
  schedulerLog(`[${timestamp}] scheduler: runSyncLegacy START`);
  if (schedulerIsRunning) {
    schedulerLog(`[${timestamp}] scheduler: already running, skipping this tick`);
    return { skipped: true, reason: 'already_running' };
  }

  // Validar janela de serviço (startTime - endTime)
  // Rodar Agora (force=true) ignora a janela de início/fim
  const now = new Date();
  const startTime = config.startTime || '00:00';
  const endTime = config.endTime || '05:00';
  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);
  const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), startH, startM);
  const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), endH, endM);
  if (!config.force) {
    if (now < startDate || now > endDate) {
      schedulerLog(`[${timestamp}] scheduler: outside service window (${startTime}-${endTime}), skipping`);
      return { skipped: true, reason: 'outside_service_window' };
    }
  } else {
    schedulerLog(`[${timestamp}] scheduler: Rodar Agora - ignorando janela de serviço`);
  }

  schedulerIsRunning = true;
  try {
    const { sourceDirectory, gitRepoPath, pattern } = config;
    if (!sourceDirectory) {
      throw new Error('Diretório de origem não informado');
    }
    if (!gitRepoPath) {
      throw new Error('Repositório Git não informado');
    }

    schedulerLog(`[${timestamp}] scheduler: Escaneando diretório: ${sourceDirectory}`);
    schedulerLog(`[${timestamp}] scheduler: Repositório Git: ${gitRepoPath}`);

    const files = await fs.readdir(sourceDirectory, { withFileTypes: true });
    const versionedFiles = [];
    const versionRegex = /(.+?)[_-]?[Vv](\d+)$/;
    for (const file of files) {
      if (file.isFile()) {
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        const match = nameWithoutExt.match(versionRegex);
        if (match) {
          versionedFiles.push({ name: file.name, baseName: match[1], version: parseInt(match[2]), fullPath: path.join(sourceDirectory, file.name) });
        }
      }
    }

    const grouped = {};
    versionedFiles.forEach(f => {
      if (!grouped[f.baseName]) grouped[f.baseName] = [];
      grouped[f.baseName].push(f);
    });
    Object.keys(grouped).forEach(k => grouped[k].sort((a, b) => a.version - b.version));

    schedulerLog(`[${timestamp}] scheduler: Encontrados ${Object.keys(grouped).length} grupos de arquivos`);

    // Garantir que o repositório Git existe
    try {
      await fs.access(gitRepoPath);
    } catch {
      schedulerLog(`[${timestamp}] scheduler: Criando diretório Git: ${gitRepoPath}`);
      await fs.mkdir(gitRepoPath, { recursive: true });
    }

    const gitDir = path.join(gitRepoPath, '.git');
    try {
      await fs.access(gitDir);
    } catch {
      schedulerLog(`[${timestamp}] scheduler: Inicializando repositório Git`);
      await execAsync('git init', { cwd: gitRepoPath });
      await execAsync('git branch -M main', { cwd: gitRepoPath });
      await execAsync('git config user.name "Legacy Version Migrator"', { cwd: gitRepoPath });
      await execAsync('git config user.email "migrator@legacy.local"', { cwd: gitRepoPath });
      await execAsync('git config commit.gpgSign false', { cwd: gitRepoPath });
    }

    const tagPattern = pattern || '_V';
    const results = [];
    let processed = 0;

    for (const baseName of Object.keys(grouped)) {
      // Verificar se ainda estamos dentro do horário de parada antes de cada arquivo
      // Rodar Agora (force=true) ignora o limite de parada
      if (!config.force) {
        const checkNow = new Date();
        if (checkNow > endDate) {
          schedulerLog(`[${timestamp}] scheduler: end time reached, stopping at ${baseName}`);
          return { success: true, results, processedAt: new Date().toLocaleString('pt-BR'), stopped: true, reason: 'end_time_reached' };
        }
      }

      const filesGroup = grouped[baseName];
      schedulerLog(`[${timestamp}] scheduler: Processando ${baseName} (${filesGroup.length} versões)`);

      for (const file of filesGroup) {
        // Verificar horário de parada antes de cada versão
        // Rodar Agora (force=true) ignora o limite de parada
        if (!config.force) {
          const checkNow2 = new Date();
          if (checkNow2 > endDate) {
            schedulerLog(`[${timestamp}] scheduler: end time reached, stopping at ${file.name}`);
            return { success: true, results, processedAt: new Date().toLocaleString('pt-BR'), stopped: true, reason: 'end_time_reached' };
          }
        }

        const baseNameWithoutExt = baseName.replace(/\.[^/.]+$/, '');
        const tagName = `${baseNameWithoutExt}${tagPattern}${file.version}`;

        // Verificar se tag já existe no Git
        try {
          const { stdout: gitTags } = await execAsync('git tag -l', { cwd: gitRepoPath });
          const tagExists = gitTags.split('\n').includes(tagName);
          if (tagExists) {
            schedulerLog(`[${timestamp}] scheduler: ${file.name} - tag ${tagName} já existe, pulando`);
            results.push({ file: file.name, version: file.version, status: 'skipped_tag_exists' });
            continue;
          }
        } catch (err) {
          schedulerLog(`[${timestamp}] scheduler: ${file.name} - erro ao verificar tag: ${err.message}`);
        }

        // Copiar arquivo para o repositório Git
        const gitTargetPath = path.join(gitRepoPath, baseName);
        await fs.copyFile(file.fullPath, gitTargetPath);
        schedulerLog(`[${timestamp}] scheduler: ${file.name} - copiado para Git`);

        // Commit
        await execAsync('git add .', { cwd: gitRepoPath });
        const commitMessage = `Version ${file.version} of ${baseName}`;
        await execAsync(`git commit --allow-empty -m "${commitMessage}"`, { cwd: gitRepoPath });
        schedulerLog(`[${timestamp}] scheduler: ${file.name} - commit: ${commitMessage}`);

        // Criar tag
        try {
          await execAsync(`git tag ${tagName}`, { cwd: gitRepoPath });
          schedulerLog(`[${timestamp}] scheduler: ${file.name} - tag criada: ${tagName}`);
        } catch (tagErr) {
          schedulerLog(`[${timestamp}] scheduler: ${file.name} - tag já existe, deletando e recriando`);
          await execAsync(`git tag -d ${tagName}`, { cwd: gitRepoPath }).catch(() => {});
          await execAsync(`git tag ${tagName}`, { cwd: gitRepoPath });
          schedulerLog(`[${timestamp}] scheduler: ${file.name} - tag recriada: ${tagName}`);
        }

        // Mover main para a versão/tag mais recente
        try {
          await execAsync(`git checkout main`, { cwd: gitRepoPath });
          await execAsync(`git reset --hard ${tagName}`, { cwd: gitRepoPath });
          schedulerLog(`[${timestamp}] scheduler: main movido para ${tagName}`);
        } catch (checkoutErr) {
          schedulerLog(`[${timestamp}] scheduler: ${file.name} - erro ao mover main: ${checkoutErr.message}`);
        }

        processed++;
        results.push({ file: file.name, version: file.version, status: 'synced', tag: tagName });
      }
    }

    schedulerLog(`[${timestamp}] scheduler: Sincronização concluída. ${processed} arquivo(s) processado(s).`);
    return { success: true, results, processedAt: new Date().toLocaleString('pt-BR'), processed };
  } catch (error) {
    schedulerLog(`[${timestamp}] scheduler: ERROR: ${error.message}`);
    return { success: false, error: error.message };
  } finally {
    schedulerIsRunning = false;
  }
}

ipcMain.handle('validate-cron', (event, cronExpression) => {
  return validateCronExpression(cronExpression);
});

ipcMain.handle('start-scheduler', async (event, config) => {
  try {
    // Se já existe um agendamento ativo, para automaticamente para substituir
    if (schedulerTask) {
      schedulerTask.stop();
      schedulerTask = null;
      schedulerConfig = null;
    }
    const validation = validateCronExpression(config.cronExpression);
    if (!validation.success) {
      return { success: false, error: `Expressão cron inválida: ${validation.error}` };
    }
    schedulerConfig = config;
    schedulerTask = cron.schedule(config.cronExpression, async () => {
      await runSyncLegacy(config);
    }, { scheduled: true, timezone: 'America/Sao_Paulo' });
    schedulerTask.start();
    const nextDates = nextCronDates(config.cronExpression, 5);
    return {
      success: true,
      message: 'Agendamento iniciado com sucesso',
      nextExecutions: nextDates.success ? nextDates.dates : []
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('stop-scheduler', async () => {
  try {
    if (schedulerTask) {
      schedulerTask.stop();
      schedulerTask = null;
      schedulerConfig = null;
      return { success: true, message: 'Agendamento parado com sucesso' };
    }
    return { success: true, message: 'Nenhum agendamento ativo' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-scheduler-status', () => {
  const nextDates = schedulerConfig ? nextCronDates(schedulerConfig.cronExpression, 5) : { success: false, dates: [] };
  return {
    active: !!schedulerTask,
    config: schedulerConfig,
    isRunning: schedulerIsRunning,
    nextExecutions: nextDates.success ? nextDates.dates : []
  };
});

ipcMain.handle('run-sync-now', async (event, config) => {
  try {
    const validation = validateCronExpression(config.cronExpression);
    if (!validation.success) {
      return { success: false, error: `Expressão cron inválida: ${validation.error}` };
    }
    // Rodar Agora ignora a janela de serviço (force=true)
    config.force = true;
    return await runSyncLegacy(config);
  } catch (error) {
    return { success: false, error: error.message };
  }
});
