const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
	selectDirectory: () => ipcRenderer.invoke('select-directory'),
	scanDirectory: (directory, pattern) => ipcRenderer.invoke('scan-directory', directory, pattern),
	migrateToGit: (directory, groupedFiles, createTags, gitRepoPath) => ipcRenderer.invoke('migrate-to-git', directory, groupedFiles, createTags, gitRepoPath),
	migrateAllToGit: (directory, groupedFiles, createTags, gitRepoPath, pattern) => ipcRenderer.invoke('migrate-all-to-git', directory, groupedFiles, createTags, gitRepoPath, pattern),
	generateTestStructure: (directory, fileName, versionCount, pattern) => ipcRenderer.invoke('generate-test-structure', directory, fileName, versionCount, pattern),
	listLooseFiles: (directory, page, pageSize, search) => ipcRenderer.invoke('list-loose-files', directory, page, pageSize, search),
	listReservedFiles: (page, pageSize, search) => ipcRenderer.invoke('list-reserved-files', page, pageSize, search),
	listVersionedFiles: (directory, page, pageSize, search) => ipcRenderer.invoke('list-versioned-files', directory, page, pageSize, search),
	getFileVersions: (directory, baseName) => ipcRenderer.invoke('get-file-versions', directory, baseName),
	listGitVersions: (gitRepoPath) => ipcRenderer.invoke('list-git-versions', gitRepoPath),
	getFileTags: (gitRepoPath, fileName) => ipcRenderer.invoke('get-file-tags', gitRepoPath, fileName),
	getFileCommits: (gitRepoPath, fileName) => ipcRenderer.invoke('get-file-commits', gitRepoPath, fileName),
	checkFileInGit: (gitRepoPath, fileName, version, pattern) => ipcRenderer.invoke('check-file-in-git', gitRepoPath, fileName, version, pattern),
	commitReservedFile: (fileName, fontesDirectory, versionDirectory, gitRepoPath, pattern) => ipcRenderer.invoke('commit-reserved-file', fileName, fontesDirectory, versionDirectory, gitRepoPath, pattern),
	reserveFile: (versionFilePath, fontesDirectory, gitRepoPath, pattern) => ipcRenderer.invoke('reserve-file', versionFilePath, fontesDirectory, gitRepoPath, pattern),
	downloadFile: (versionFilePath, fontesDirectory, gitRepoPath, pattern) => ipcRenderer.invoke('download-file', versionFilePath, fontesDirectory, gitRepoPath, pattern),
	saveConfig: (config) => ipcRenderer.invoke('save-config', config),
	loadConfig: () => ipcRenderer.invoke('load-config'),
	onProgressUpdate: (callback) => ipcRenderer.on('progress-update', callback)
});
