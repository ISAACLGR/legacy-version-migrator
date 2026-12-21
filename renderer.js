const directoryPath = document.getElementById('directoryPath');
const selectDirBtn = document.getElementById('selectDirBtn');
const gitRepoPath = document.getElementById('gitRepoPath');
const patternInput = document.getElementById('patternInput');
const createTags = document.getElementById('createTags');
const saveConfigBtn = document.getElementById('saveConfigBtn');
const scanBtn = document.getElementById('scanBtn');
const resultsSection = document.getElementById('resultsSection');
const resultsContainer = document.getElementById('resultsContainer');
const migrateSection = document.getElementById('migrateSection');
const migrateBtn = document.getElementById('migrateBtn');
const loading = document.getElementById('loading');
const statusMessage = document.getElementById('statusMessage');
const testFileName = document.getElementById('testFileName');
const testVersionCount = document.getElementById('testVersionCount');
const testPattern = document.getElementById('testPattern');
const generateTestBtn = document.getElementById('generateTestBtn');
const reloadBtn = document.getElementById('reloadBtn');

// Loose files tab elements
const looseSearch = document.getElementById('looseSearch');
const looseFileList = document.getElementById('looseFileList');
const loosePrevBtn = document.getElementById('loosePrevBtn');
const looseNextBtn = document.getElementById('looseNextBtn');
const loosePageInfo = document.getElementById('loosePageInfo');

// Reserved files tab elements
const reservedSearch = document.getElementById('reservedSearch');
const reservedFileList = document.getElementById('reservedFileList');
const reservedPrevBtn = document.getElementById('reservedPrevBtn');
const reservedNextBtn = document.getElementById('reservedNextBtn');
const reservedPageInfo = document.getElementById('reservedPageInfo');

// Versions tab elements
const versionsSearch = document.getElementById('versionsSearch');
const versionsFileList = document.getElementById('versionsFileList');
const versionsPrevBtn = document.getElementById('versionsPrevBtn');
const versionsNextBtn = document.getElementById('versionsNextBtn');
const versionsPageInfo = document.getElementById('versionsPageInfo');

// Git versions tab elements
const gitVersionsRepoPath = document.getElementById('gitVersionsRepoPath');
const loadGitVersionsBtn = document.getElementById('loadGitVersionsBtn');
const gitVersionsSection = document.getElementById('gitVersionsSection');
const gitVersionsList = document.getElementById('gitVersionsList');
const gitFileDetailsSection = document.getElementById('gitFileDetailsSection');
const gitFileDetailsTitle = document.getElementById('gitFileDetailsTitle');
const gitFileDetailsList = document.getElementById('gitFileDetailsList');
const listTagsBtn = document.getElementById('listTagsBtn');
const listCommitsBtn = document.getElementById('listCommitsBtn');

// Progress modal elements
const progressModal = document.getElementById('progressModal');
const modalTitle = document.getElementById('modalTitle');
const modalLogs = document.getElementById('modalLogs');
const modalCloseBtn = document.getElementById('modalCloseBtn');

let selectedGitFile = null;
let progressLogs = [];

let currentDirectory = 'C:\\fontes';
let groupedFiles = null;
let fontesDirectory = 'C:\\fontes\\fontes';
let versionDirectory = 'C:\\fontes\\versoes';

// Pagination state
let looseCurrentPage = 1;
let looseTotalPages = 1;
let versionsCurrentPage = 1;
let versionsTotalPages = 1;
let reservedCurrentPage = 1;
let reservedTotalPages = 1;

// Enable scan button since directory is fixed
scanBtn.disabled = false;

// ==================== Scheduler (Agendamento) Element References ====================
const schedulerCron = document.getElementById('schedulerCron');
const schedulerStartTime = document.getElementById('schedulerStartTime');
const schedulerEndTime = document.getElementById('schedulerEndTime');
const schedulerToggleBtn = document.getElementById('schedulerToggleBtn');
const schedulerValidateBtn = document.getElementById('schedulerValidateBtn');
const schedulerRunNowBtn = document.getElementById('schedulerRunNowBtn');
const schedulerPreset = document.getElementById('schedulerPreset');
const schedulerCronHint = document.getElementById('schedulerCronHint');
const schedulerStatus = document.getElementById('schedulerStatus');
const schedulerNextExecutions = document.getElementById('schedulerNextExecutions');
const schedulerActiveIndicator = document.getElementById('schedulerActiveIndicator');
const schedulerLog = document.getElementById('schedulerLog');

let schedulerActive = false;

// Presets de cron para facilitar (usuário não familiarizado com cron)
const cronPresets = [
  { label: 'A cada 5 segundos', value: '*/5 * * * * *' },
  { label: 'A cada meia hora', value: '0 */30 * * * *' },
  { label: 'Todo dia menos final de semana', value: '0 0 * * 1-5' },
  { label: 'Só final de semana', value: '0 0 * * 6,0' },
  { label: 'A cada hora', value: '0 * * * *' },
  { label: 'A cada 6 horas', value: '0 */6 * * *' },
  { label: 'Todo dia às 08:00', value: '0 8 * * *' },
  { label: 'Todo dia às 12:00', value: '0 12 * * *' },
  { label: 'Todo dia às 18:00', value: '0 18 * * *' },
  { label: 'Todo dia à meia-noite', value: '0 0 * * *' },
  { label: 'Toda segunda às 08:00', value: '0 8 * * 1' },
  { label: 'Todo dia 1 do mês às 08:00', value: '0 8 1 * *' },
  { label: 'Personalizado', value: '' }
];

// Conectar o select de presets (já no HTML) ao campo cron
if (schedulerPreset) {
  schedulerPreset.addEventListener('change', () => {
    const val = schedulerPreset.value;
    if (schedulerCron) schedulerCron.value = val;
    if (val && schedulerCronHint) {
      schedulerCronHint.textContent = `Expressão: ${val}`;
      schedulerCronHint.style.color = '#10b981';
    } else if (schedulerCronHint) {
      schedulerCronHint.textContent = 'Digite uma expressão cron personalizada';
      schedulerCronHint.style.color = '#6b7280';
    }
  });
}

function addSchedulerLog(message) {
  if (!schedulerLog) return;
  const timestamp = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const line = `[${timestamp}] ${message}\n`;
  schedulerLog.textContent += line;
  schedulerLog.scrollTop = schedulerLog.scrollHeight;
}

function clearSchedulerLog() {
  if (schedulerLog) schedulerLog.textContent = '';
}

function renderNextExecutions(dates) {
  if (!schedulerNextExecutions) return;
  schedulerNextExecutions.innerHTML = '';
  if (!dates || dates.length === 0) {
    schedulerNextExecutions.innerHTML = '<p style="color:#9ca3af;">Nenhuma execução agendada</p>';
    return;
  }
  dates.forEach(d => {
    const div = document.createElement('div');
    div.className = 'file-item';
    div.style.background = '#f9fafb';
    div.style.border = '1px solid #e5e7eb';
    const dateSpan = document.createElement('span');
    dateSpan.className = 'file-name';
    dateSpan.textContent = new Date(d).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const labelSpan = document.createElement('span');
    labelSpan.className = 'file-meta';
    labelSpan.textContent = 'Próxima sync';
    div.appendChild(dateSpan);
    div.appendChild(labelSpan);
    schedulerNextExecutions.appendChild(div);
  });
}

schedulerValidateBtn.addEventListener('click', async () => {
  const cronExpr = schedulerCron.value.trim();
  if (!cronExpr) {
    showStatus('error', 'Informe uma expressão cron');
    return;
  }
  const result = await window.electronAPI.validateCron(cronExpr);
  if (result.success) {
    schedulerCronHint.textContent = 'Expressão cron válida';
    schedulerCronHint.style.color = '#10b981';
    showStatus('success', 'Expressão cron válida');
    addSchedulerLog('Expressão cron validada: ' + cronExpr);
  } else {
    schedulerCronHint.textContent = 'Expressão cron inválida: ' + result.error;
    schedulerCronHint.style.color = '#ef4444';
    showStatus('error', 'Expressão cron inválida: ' + result.error);
  }
});

schedulerToggleBtn.addEventListener('click', async () => {
  if (schedulerActive) {
    const result = await window.electronAPI.stopScheduler();
    if (result.success) {
      schedulerActive = false;
      schedulerToggleBtn.textContent = 'Ativar Agendamento';
      schedulerToggleBtn.className = 'btn btn-secondary';
      schedulerActiveIndicator.textContent = 'Inativo';
      schedulerActiveIndicator.style.color = '#6b7280';
      schedulerStatus.textContent = 'Agendamento parado';
      schedulerNextExecutions.innerHTML = '';
      showStatus('success', 'Agendamento desativado');
      addSchedulerLog('Agendamento desativado');
    } else {
      showStatus('error', 'Erro ao parar agendamento: ' + result.error);
    }
  } else {
    const cronExpr = schedulerCron.value.trim();
    if (!cronExpr) {
      showStatus('error', 'Informe uma expressão cron');
      return;
    }
    const validation = await window.electronAPI.validateCron(cronExpr);
    if (!validation.success) {
      showStatus('error', 'Expressão cron inválida: ' + validation.error);
      return;
    }
    const config = await window.electronAPI.loadConfig();
    const configData = config.success ? config.config : {};

    const schedulerConfig = {
      cronExpression: cronExpr,
      sourceDirectory: configData.sourceDirectory || 'C:\\fontes\\versoes',
      gitRepoPath: configData.gitRepoPath || null,
      pattern: configData.pattern || '_V',
      startTime: schedulerStartTime.value || '00:00',
      endTime: schedulerEndTime.value || '05:00'
    };
    const result = await window.electronAPI.startScheduler(schedulerConfig);
    if (result.success) {
      schedulerActive = true;
      schedulerToggleBtn.textContent = 'Desativar Agendamento';
      schedulerToggleBtn.className = 'btn btn-primary';
      schedulerActiveIndicator.textContent = 'Ativo';
      schedulerActiveIndicator.style.color = '#10b981';
      schedulerStatus.textContent = 'Agendamento ativo';
      renderNextExecutions(result.nextExecutions || []);
      showStatus('success', 'Agendamento ativado');
      addSchedulerLog('Agendamento ativado: ' + cronExpr);
    } else {
      showStatus('error', 'Erro ao iniciar agendamento: ' + result.error);
    }
  }
});

schedulerRunNowBtn.addEventListener('click', async () => {
  const cronExpr = schedulerCron.value.trim();
  if (!cronExpr) {
    showStatus('error', 'Informe uma expressão cron');
    return;
  }
  const validation = await window.electronAPI.validateCron(cronExpr);
  if (!validation.success) {
    showStatus('error', 'Expressão cron inválida: ' + validation.error);
    return;
  }
  const config = await window.electronAPI.loadConfig();
  const configData = config.success ? config.config : {};

  const runConfig = {
    cronExpression: cronExpr,
    sourceDirectory: configData.sourceDirectory || 'C:\\fontes\\versoes',
    gitRepoPath: configData.gitRepoPath || null,
    pattern: configData.pattern || '_V',
    startTime: schedulerStartTime.value || '00:00',
    endTime: schedulerEndTime.value || '05:00'
  };
  const result = await window.electronAPI.runSyncNow(runConfig);
  if (result.skipped) {
    showStatus('warning', 'Sincronização já está em andamento, ignorando este disparo.');
    addSchedulerLog('Sincronização ignorada: já está em andamento');
  } else if (result.success) {
    showStatus('success', 'Sincronização executada: ' + result.results.length + ' arquivo(s) processado(s) em ' + result.processedAt);
    addSchedulerLog('Sincronização executada: ' + result.results.length + ' arquivo(s)');
    addSchedulerLog('Próximas execuções: ' + (result.nextExecutions || []).join(', '));
  } else {
    showStatus('error', 'Erro na sincronização: ' + result.error);
    addSchedulerLog('Erro na sincronização: ' + result.error);
  }
});

async function refreshSchedulerStatus() {
  const status = await window.electronAPI.getSchedulerStatus();

  // Herdar configurações existentes nos campos do formulário (se ainda não preenchidos)
  const config = await window.electronAPI.loadConfig();
  if (config.success && config.config) {
    if (config.config.gitRepoPath && schedulerGitRepo && !schedulerGitRepo.value.trim()) {
      schedulerGitRepo.value = config.config.gitRepoPath;
    }
    if (config.config.pattern && schedulerPattern && !schedulerPattern.value.trim()) {
      schedulerPattern.value = config.config.pattern;
    }
  }

  schedulerActive = status.active;
  schedulerToggleBtn.textContent = status.active ? 'Desativar Agendamento' : 'Ativar Agendamento';
  schedulerToggleBtn.className = status.active ? 'btn btn-primary' : 'btn btn-secondary';
  schedulerActiveIndicator.textContent = status.active ? 'Ativo' : 'Inativo';
  schedulerActiveIndicator.style.color = status.active ? '#10b981' : '#6b7280';
  schedulerStatus.textContent = status.active ? 'Agendamento ativo' : 'Agendamento parado';
  if (status.nextExecutions && status.nextExecutions.length > 0) {
    renderNextExecutions(status.nextExecutions);
  }
}

// Tab switching
document.querySelectorAll('.tab').forEach(tab => {
	tab.addEventListener('click', () => {
		document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
		document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

		tab.classList.add('active');
		const tabId = tab.dataset.tab;
		document.getElementById(`${tabId}-tab`).classList.add('active');

		// Load data when switching to loose, versions, reserved, or git-versions tabs
		if (tabId === 'loose') {
			loadLooseFiles();
		} else if (tabId === 'reserved') {
			loadReservedFiles();
		} else if (tabId === 'versions') {
			loadVersionedFiles();
		} else if (tabId === 'git-versions') {
			// Load git repo path from config
			gitVersionsRepoPath.value = gitRepoPath.value || '';
		} else if (tabId === 'scheduler') {
			refreshSchedulerStatus();
		}
	});
});

// Select directory (migrate tab)
selectDirBtn.addEventListener('click', async () => {
	const dir = await window.electronAPI.selectDirectory();
	if (dir) {
		currentDirectory = dir;
		directoryPath.value = dir;
		scanBtn.disabled = false;
		hideStatus();
	}
});

// Scan directory
scanBtn.addEventListener('click', async () => {
	if (!currentDirectory) return;

	const pattern = patternInput.value || '_V';
	showLoading();

	const result = await window.electronAPI.scanDirectory(currentDirectory, pattern);

	hideLoading();

	if (result.success) {
		groupedFiles = result.grouped;
		displayResults(groupedFiles);
		resultsSection.style.display = 'block';

		if (Object.keys(groupedFiles).length > 0) {
			migrateSection.style.display = 'block';
			showStatus('info', `Encontrados ${Object.keys(groupedFiles).length} grupos de arquivos versionados`);
		} else {
			showStatus('info', 'Nenhum arquivo versionado encontrado com o padrão especificado');
			migrateSection.style.display = 'none';
		}
	} else {
		showStatus('error', `Erro ao escanear diretório: ${result.error}`);
		resultsSection.style.display = 'none';
		migrateSection.style.display = 'none';
	}
});

// Migrate to Git
migrateBtn.addEventListener('click', async () => {
	if (!currentDirectory || !groupedFiles) return;

	const shouldCreateTags = createTags.checked;
	const repoPath = gitRepoPath.value.trim() || null;
	showLoading();

	const result = await window.electronAPI.migrateToGit(currentDirectory, groupedFiles, shouldCreateTags, repoPath);

	hideLoading();

	if (result.success) {
		showStatus('success', `Migração concluída! ${result.results.length} arquivos migrados para Git.`);
	} else {
		showStatus('error', `Erro na migração: ${result.error}`);
	}
});

// Generate test structure
generateTestBtn.addEventListener('click', async () => {
	const versionCount = parseInt(testVersionCount.value);
	const pattern = testPattern.value || '_v';

	if (isNaN(versionCount) || versionCount < 1) {
		showStatus('error', 'Informe uma quantidade válida de versões');
		return;
	}

	// Generate random file name
	const randomName = 'arquivo_' + Math.random().toString(36).substring(2, 10);
	testFileName.value = randomName;

	showLoading();

	const result = await window.electronAPI.generateTestStructure(versionDirectory, randomName, versionCount, pattern);

	hideLoading();

	if (result.success) {
		showStatus('success', result.message);
		loadVersionedFiles(); // Refresh versions list
	} else {
		showStatus('error', `Erro ao gerar estrutura: ${result.error}`);
	}
});

function displayResults(grouped) {
	resultsContainer.innerHTML = '';

	for (const baseName of Object.keys(grouped)) {
		const files = grouped[baseName];

		const groupDiv = document.createElement('div');
		groupDiv.className = 'file-group';

		const title = document.createElement('div');
		title.className = 'file-group-title';
		title.textContent = baseName;
		groupDiv.appendChild(title);

		files.forEach(file => {
			const itemDiv = document.createElement('div');
			itemDiv.className = 'file-item';

			const nameSpan = document.createElement('span');
			nameSpan.className = 'file-name';
			nameSpan.textContent = file.name;

			const versionSpan = document.createElement('span');
			versionSpan.className = 'file-version';
			versionSpan.textContent = `V${file.version}`;

			itemDiv.appendChild(nameSpan);
			itemDiv.appendChild(versionSpan);
			groupDiv.appendChild(itemDiv);
		});

		resultsContainer.appendChild(groupDiv);
	}
}

function showLoading() {
	loading.classList.add('active');
	scanBtn.disabled = true;
	migrateBtn.disabled = true;
}

function hideLoading() {
	loading.classList.remove('active');
	if (currentDirectory) {
		scanBtn.disabled = false;
	}
	if (groupedFiles && Object.keys(groupedFiles).length > 0) {
		migrateBtn.disabled = false;
	}
}

function showStatus(type, message) {
	statusMessage.className = `status ${type}`;
	statusMessage.textContent = message;
}

function hideStatus() {
	statusMessage.className = 'status';
	statusMessage.textContent = '';
}

// Load loose files
async function loadLooseFiles(page = 1) {
	const search = looseSearch.value.trim();
	const result = await window.electronAPI.listLooseFiles(fontesDirectory, page, 50, search);

	if (result.success) {
		looseCurrentPage = result.currentPage;
		looseTotalPages = result.totalPages;

		displayLooseFiles(result.files);
		updateLoosePagination();
	} else {
		looseFileList.innerHTML = `<p style="text-align: center; color: #999;">Erro: ${result.error}</p>`;
	}
}

// Display loose files
function displayLooseFiles(files) {
	if (files.length === 0) {
		looseFileList.innerHTML = '<p style="text-align: center; color: #999;">Nenhum arquivo encontrado</p>';
		return;
	}

	looseFileList.innerHTML = '';
	files.forEach(file => {
		const itemDiv = document.createElement('div');
		itemDiv.className = 'file-item';

		const nameSpan = document.createElement('span');
		nameSpan.className = 'file-name';
		nameSpan.textContent = file.name;

		const metaSpan = document.createElement('span');
		metaSpan.className = 'file-meta';
		metaSpan.textContent = formatFileSize(file.size);

		itemDiv.appendChild(nameSpan);
		itemDiv.appendChild(metaSpan);
		looseFileList.appendChild(itemDiv);
	});
}

// Update loose pagination
function updateLoosePagination() {
	loosePageInfo.textContent = `Página ${looseCurrentPage} de ${looseTotalPages}`;
	loosePrevBtn.disabled = looseCurrentPage <= 1;
	looseNextBtn.disabled = looseCurrentPage >= looseTotalPages;
}

// Load reserved files
async function loadReservedFiles(page = 1) {
	const search = reservedSearch.value.trim();
	const result = await window.electronAPI.listReservedFiles(page, 50, search);

	if (result.success) {
		reservedCurrentPage = result.currentPage;
		reservedTotalPages = result.totalPages;

		displayReservedFiles(result.files);
		updateReservedPagination();
	} else {
		reservedFileList.innerHTML = `<p style="text-align: center; color: #999;">Erro: ${result.error}</p>`;
	}
}

// Display reserved files
function displayReservedFiles(files) {
	if (files.length === 0) {
		reservedFileList.innerHTML = '<p style="text-align: center; color: #999;">Nenhum arquivo reservado encontrado</p>';
		return;
	}

	reservedFileList.innerHTML = '';
	files.forEach(file => {
		const itemDiv = document.createElement('div');
		itemDiv.className = 'file-item';

		const nameSpan = document.createElement('span');
		nameSpan.className = 'file-name';
		nameSpan.textContent = file.name;

		const metaSpan = document.createElement('span');
		metaSpan.className = 'file-meta';
		metaSpan.textContent = formatFileSize(file.size);

		itemDiv.appendChild(nameSpan);
		itemDiv.appendChild(metaSpan);

		// Add modified indicator and commit button
		if (file.isModified) {
			const modifiedBadge = document.createElement('span');
			modifiedBadge.className = 'badge-modified';
			modifiedBadge.textContent = 'Editado';
			modifiedBadge.style.cssText = 'background: #f59e0b; color: white; padding: 2px 8px; border-radius: 4px; font-size: 11px; margin-left: 8px;';
			itemDiv.appendChild(modifiedBadge);

			const commitBtn = document.createElement('button');
			commitBtn.className = 'btn-commit';
			commitBtn.textContent = 'Comitar';
			commitBtn.style.cssText = 'margin-left: 8px; padding: 4px 12px; background: #10b981; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px;';
			commitBtn.onclick = () => commitReservedFile(file.name);
			itemDiv.appendChild(commitBtn);
		}

		reservedFileList.appendChild(itemDiv);
	});
}

// Update reserved pagination
function updateReservedPagination() {
	reservedPageInfo.textContent = `Página ${reservedCurrentPage} de ${reservedTotalPages}`;
	reservedPrevBtn.disabled = reservedCurrentPage <= 1;
	reservedNextBtn.disabled = reservedCurrentPage >= reservedTotalPages;
}

// Load versioned files
async function loadVersionedFiles(page = 1) {
	const search = versionsSearch.value.trim();
	const result = await window.electronAPI.listVersionedFiles(versionDirectory, page, 50, search);

	if (result.success) {
		versionsCurrentPage = result.currentPage;
		versionsTotalPages = result.totalPages;

		displayVersionedFiles(result.files);
		updateVersionsPagination();
	} else {
		versionsFileList.innerHTML = `<p style="text-align: center; color: #999;">Erro: ${result.error}</p>`;
	}
}

// Display versioned files
async function displayVersionedFiles(files) {
	if (files.length === 0) {
		versionsFileList.innerHTML = '<p style="text-align: center; color: #999;">Nenhum arquivo encontrado</p>';
		return;
	}
	versionsFileList.innerHTML = '';
	const repoPath = gitRepoPath.value.trim() || null;
	const pattern = patternInput.value.trim() || '_V';

	for (const file of files) {
		const itemDiv = document.createElement('div');
		itemDiv.className = 'file-item';
		itemDiv.style.cursor = 'pointer';

		const nameSpan = document.createElement('span');
		nameSpan.className = 'file-name';
		nameSpan.textContent = file.baseName;
		nameSpan.style.color = '#4f46e5';
		nameSpan.style.textDecoration = 'underline';

		// Check if file is in Git
		if (repoPath) {
			const gitCheck = await window.electronAPI.checkFileInGit(repoPath, file.name, file.version, pattern);
			if (gitCheck.success && gitCheck.inGit) {
				const gitIcon = document.createElement('span');
				gitIcon.textContent = ' 📦';
				gitIcon.style.fontSize = '14px';
				nameSpan.appendChild(gitIcon);
			}
		}

		const rightDiv = document.createElement('div');
		rightDiv.style.display = 'flex';
		rightDiv.style.alignItems = 'center';
		rightDiv.style.gap = '15px';

		const metaSpan = document.createElement('span');
		metaSpan.className = 'file-meta';
		let metaText = `Última: V${file.version} | ${formatFileSize(file.size)}`;
		let inGit = false;
		if (repoPath) {
			const gitCheck = await window.electronAPI.checkFileInGit(repoPath, file.name, file.version, pattern);
			if (gitCheck.success && gitCheck.inGit) {
				inGit = true;
				const gitIcon = document.createElement('span');
				gitIcon.textContent = ' 📦';
				gitIcon.style.fontSize = '14px';
				nameSpan.appendChild(gitIcon);
				metaText += ' | ✓ No Git';
				metaSpan.style.color = '#10b981';
				metaSpan.style.fontWeight = '600';
			}
		}
		metaSpan.textContent = metaText;

		const actionsDiv = document.createElement('div');
		actionsDiv.className = 'file-actions';

		const reserveBtn = document.createElement('button');
		reserveBtn.className = 'btn-reserve';
		reserveBtn.textContent = 'Reservar';
		reserveBtn.onclick = (e) => {
			e.stopPropagation();
			reserveFile(file.path);
		};

		const downloadBtn = document.createElement('button');
		downloadBtn.className = 'btn-download';
		downloadBtn.textContent = 'Baixar';
		downloadBtn.onclick = (e) => {
			e.stopPropagation();
			downloadFile(file.path);
		};

		const allGitBtn = document.createElement('button');
		allGitBtn.className = 'btn-all-git';
		allGitBtn.textContent = 'All Git';
		allGitBtn.onclick = (e) => {
			e.stopPropagation();
			migrateAllVersions(file.baseName);
		};

		actionsDiv.appendChild(reserveBtn);
		actionsDiv.appendChild(downloadBtn);
		actionsDiv.appendChild(allGitBtn);

		const expandIcon = document.createElement('span');
		expandIcon.textContent = '▼';
		expandIcon.style.color = '#6b7280';
		expandIcon.style.fontSize = '12px';

		rightDiv.appendChild(metaSpan);
		rightDiv.appendChild(actionsDiv);
		rightDiv.appendChild(expandIcon);

		itemDiv.appendChild(nameSpan);
		itemDiv.appendChild(rightDiv);

		// Create expanded versions container (hidden by default)
		const versionsContainer = document.createElement('div');
		versionsContainer.className = 'versions-expanded';
		versionsContainer.style.display = 'none';
		versionsContainer.style.marginTop = '10px';
		versionsContainer.style.marginLeft = '20px';
		versionsContainer.style.borderLeft = '2px solid #e5e7eb';
		versionsContainer.style.paddingLeft = '15px';

		// Click to expand/collapse
		itemDiv.onclick = async () => {
			console.log('[DEBUG] Clicked on item:', file.baseName);
			console.log('[DEBUG] versionsContainer.style.display:', versionsContainer.style.display);
			if (versionsContainer.style.display === 'none') {
				console.log('[DEBUG] Expanding...');
				versionsContainer.style.display = 'block';
				expandIcon.textContent = '▲';

				// Load all versions if not already loaded
				if (versionsContainer.children.length === 0) {
					console.log('[DEBUG] Loading versions for:', file.baseName);
					versionsContainer.innerHTML = '<p style="color: #999;">Carregando...</p>';
					const result = await window.electronAPI.getFileVersions(versionDirectory, file.baseName);
					console.log('[DEBUG] getFileVersions result:', result);
					versionsContainer.innerHTML = '';

					if (result.success) {
						const repoPath = gitRepoPath.value.trim() || null;
						const pattern = patternInput.value.trim() || '_V';

						for (const v of result.files) {
							const vItem = document.createElement('div');
							vItem.className = 'file-item';
							vItem.style.marginTop = '8px';
							vItem.style.padding = '10px';

							const vName = document.createElement('span');
							vName.className = 'file-name';
							vName.textContent = v.name;

							// Check if version is in Git
							if (repoPath) {
								const gitCheck = await window.electronAPI.checkFileInGit(repoPath, v.name, v.version, pattern);
								if (gitCheck.success && gitCheck.inGit) {
									const gitIcon = document.createElement('span');
									gitIcon.textContent = ' 📦';
									gitIcon.style.fontSize = '14px';
									vName.appendChild(gitIcon);
								}
							}

							const vRight = document.createElement('div');
							vRight.style.display = 'flex';
							vRight.style.alignItems = 'center';
							vRight.style.gap = '15px';

							const vMeta = document.createElement('span');
							vMeta.className = 'file-meta';
							vMeta.textContent = `V${v.version} | ${formatFileSize(v.size)}`;

							const vActions = document.createElement('div');
							vActions.className = 'file-actions';

							// Only show Baixar button for expanded versions (Reservar is only on parent)
							const vDownloadBtn = document.createElement('button');
							vDownloadBtn.className = 'btn-download';
							vDownloadBtn.textContent = 'Baixar';
							vDownloadBtn.onclick = (e) => {
								e.stopPropagation();
								downloadFile(v.path);
							};

							vActions.appendChild(vDownloadBtn);

							vRight.appendChild(vMeta);
							vRight.appendChild(vActions);

							vItem.appendChild(vName);
							vItem.appendChild(vRight);
							versionsContainer.appendChild(vItem);
						}
					} else {
						versionsContainer.innerHTML = `<p style="color: #999;">Erro: ${result.error}</p>`;
					}
				}
			} else {
				versionsContainer.style.display = 'none';
				expandIcon.textContent = '▼';
			}
		};

		versionsFileList.appendChild(itemDiv);
		versionsFileList.appendChild(versionsContainer);
	}
}

// Update versions pagination
function updateVersionsPagination() {
	versionsPageInfo.textContent = `Página ${versionsCurrentPage} de ${versionsTotalPages}`;
	versionsPrevBtn.disabled = versionsCurrentPage <= 1;
	versionsNextBtn.disabled = versionsCurrentPage >= versionsTotalPages;
}

// Format file size
function formatFileSize(bytes) {
	if (bytes === 0) return '0 B';
	const k = 1024;
	const sizes = ['B', 'KB', 'MB', 'GB'];
	const i = Math.floor(Math.log(bytes) / Math.log(k));
	return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Loose files search
looseSearch.addEventListener('input', () => {
	looseCurrentPage = 1;
	loadLooseFiles();
});

// Loose files pagination
loosePrevBtn.addEventListener('click', () => {
	if (looseCurrentPage > 1) {
		loadLooseFiles(looseCurrentPage - 1);
	}
});

looseNextBtn.addEventListener('click', () => {
	if (looseCurrentPage < looseTotalPages) {
		loadLooseFiles(looseCurrentPage + 1);
	}
});

// Versions search
versionsSearch.addEventListener('input', () => {
	versionsCurrentPage = 1;
	loadVersionedFiles();
});

// Versions pagination
versionsPrevBtn.addEventListener('click', () => {
	if (versionsCurrentPage > 1) {
		loadVersionedFiles(versionsCurrentPage - 1);
	}
});

versionsNextBtn.addEventListener('click', () => {
	if (versionsCurrentPage < versionsTotalPages) {
		loadVersionedFiles(versionsCurrentPage + 1);
	}
});

// Reserved files search
reservedSearch.addEventListener('input', () => {
	reservedCurrentPage = 1;
	loadReservedFiles();
});

// Reserved files pagination
reservedPrevBtn.addEventListener('click', () => {
	if (reservedCurrentPage > 1) {
		loadReservedFiles(reservedCurrentPage - 1);
	}
});

reservedNextBtn.addEventListener('click', () => {
	if (reservedCurrentPage < reservedTotalPages) {
		loadReservedFiles(reservedCurrentPage + 1);
	}
});

// Load config on startup
async function loadConfig() {
	const result = await window.electronAPI.loadConfig();
	if (result.success && result.config) {
		if (result.config.gitRepoPath) {
			gitRepoPath.value = result.config.gitRepoPath;
		}
		if (result.config.pattern) {
			patternInput.value = result.config.pattern;
		}
		if (result.config.createTags !== undefined) {
			createTags.checked = result.config.createTags;
		}
	}
}

// Save config button
saveConfigBtn.addEventListener('click', async () => {
	await saveConfig();
	showStatus('success', 'Configurações salvas com sucesso!');
});

async function saveConfig() {
	const config = {
		gitRepoPath: gitRepoPath.value.trim(),
		pattern: patternInput.value.trim(),
		createTags: createTags.checked
	};
	await window.electronAPI.saveConfig(config);
}

// Reload button
reloadBtn.addEventListener('click', () => {
	location.reload();
});

// Progress modal functions
function openProgressModal(title) {
	modalTitle.textContent = title;
	modalLogs.textContent = '';
	progressLogs = [];
	modalCloseBtn.style.display = 'none';
	progressModal.style.display = 'flex';
}

function closeProgressModal() {
	progressModal.style.display = 'none';
}

function addProgressLog(message) {
	progressLogs.push(message);
	modalLogs.textContent = progressLogs.join('\n');
	modalLogs.scrollTop = modalLogs.scrollHeight;
}

// Listen for progress updates from main process
window.electronAPI.onProgressUpdate((event, message) => {
	addProgressLog(message);
});

// Modal close button
modalCloseBtn.addEventListener('click', () => {
	closeProgressModal();
});

// Reserve file
async function reserveFile(versionFilePath) {
	console.log(`[renderer] reserveFile START: ${versionFilePath}`);
	if (!confirm('Deseja reservar este arquivo? Ele será copiado para a pasta de fontes sem o sufixo de versão.')) {
		console.log(`[renderer] reserveFile: User cancelled`);
		return;
	}

	openProgressModal('Reservando Arquivo');
	const repoPath = gitRepoPath.value.trim() || null;
	const pattern = patternInput.value.trim() || '_V';
	console.log(`[renderer] reserveFile: repoPath=${repoPath}, pattern=${pattern}`);
	const result = await window.electronAPI.reserveFile(versionFilePath, fontesDirectory, repoPath, pattern);

	console.log(`[renderer] reserveFile: Result`, result);
	if (result.success) {
		addProgressLog(`\n✓ SUCESSO: ${result.message}`);
		modalCloseBtn.style.display = 'block';
		showStatus('success', result.message);
		loadLooseFiles(); // Refresh loose files list
	} else {
		addProgressLog(`\n✗ ERRO: ${result.error}`);
		modalCloseBtn.style.display = 'block';
		showStatus('error', `Erro ao reservar: ${result.error}`);
	}
}


// Commit reserved file
async function commitReservedFile(fileName) {
	console.log(`[renderer] commitReservedFile START: ${fileName}`);
	if (!confirm(`Deseja comitar "${fileName}"? Uma nova vers�o ser� criada em vers�es e no Git.`)) {
		console.log(`[renderer] commitReservedFile: User cancelled`);
		return;
	}

	openProgressModal('Comitando Arquivo Reservado');
	const repoPath = gitRepoPath.value.trim() || null;
	const pattern = patternInput.value.trim() || '_V';
	console.log(`[renderer] commitReservedFile: repoPath=${repoPath}, pattern=${pattern}`);
	const result = await window.electronAPI.commitReservedFile(fileName, fontesDirectory, versionDirectory, repoPath, pattern);

	console.log(`[renderer] commitReservedFile: Result`, result);
	if (result.success) {
		addProgressLog(`\n? SUCESSO: ${result.message}`);
		modalCloseBtn.style.display = 'block';
		showStatus('success', result.message);
		loadReservedFiles(); // Refresh reserved files list
		loadVersionedFiles(); // Refresh versioned files list
	} else {
		addProgressLog(`\n? ERRO: ${result.error}`);
		modalCloseBtn.style.display = 'block';
		showStatus('error', `Erro ao comitar: ${result.error}`);
	}
}// Migrate all versions of a file to Git
async function migrateAllVersions(baseName) {
	if (!confirm(`Levar todas as versões de "${baseName}" para o Git?`)) {
		return;
	}

	openProgressModal('All Git - Migrando Todas as Versões');
	const repoPath = gitRepoPath.value.trim() || null;
	const pattern = patternInput.value.trim() || '_V';
	const createTags = document.getElementById('createTags').checked;

	const result = await window.electronAPI.getFileVersions(versionDirectory, baseName);

	if (!result.success) {
		addProgressLog(`\n✗ ERRO: ${result.error}`);
		modalCloseBtn.style.display = 'block';
		showStatus('error', `Erro ao buscar versões: ${result.error}`);
		return;
	}

	const allVersions = result.files;
	if (allVersions.length === 0) {
		addProgressLog(`\n⚠ Nenhuma versão encontrada para ${baseName}`);
		modalCloseBtn.style.display = 'block';
		showStatus('info', 'Nenhuma versão encontrada');
		return;
	}

	// Agrupar no formato esperado pelo handler
	const groupedFiles = {};
	groupedFiles[baseName] = allVersions.map(v => ({
		...v,
		fullPath: v.path
	}));

	const migrateResult = await window.electronAPI.migrateAllToGit(versionDirectory, groupedFiles, createTags, repoPath, pattern);

	if (migrateResult.success) {
		addProgressLog(`\n✓ SUCESSO: ${migrateResult.results.length} versões migradas para Git`);
		modalCloseBtn.style.display = 'block';
		showStatus('success', `All Git concluído: ${migrateResult.results.length} versão(ões) migrada(s)`);
	} else {
		addProgressLog(`\n✗ ERRO: ${migrateResult.error}`);
		modalCloseBtn.style.display = 'block';
		showStatus('error', `Erro no All Git: ${migrateResult.error}`);
	}
}

// Download file
async function downloadFile(versionFilePath) {
	console.log(`[renderer] downloadFile START: ${versionFilePath}`);
	if (!confirm('Deseja baixar este arquivo? Ele será copiado para a pasta de fontes com o sufixo de versão.')) {
		console.log(`[renderer] downloadFile: User cancelled`);
		return;
	}

	openProgressModal('Baixando Arquivo');
	const repoPath = gitRepoPath.value.trim() || null;
	const pattern = patternInput.value.trim() || '_V';
	console.log(`[renderer] downloadFile: repoPath=${repoPath}, pattern=${pattern}`);
	const result = await window.electronAPI.downloadFile(versionFilePath, fontesDirectory, repoPath, pattern);

	console.log(`[renderer] downloadFile: Result`, result);
	if (result.success) {
		addProgressLog(`\n✓ SUCESSO: ${result.message}`);
		modalCloseBtn.style.display = 'block';
		showStatus('success', result.message);
		loadLooseFiles(); // Refresh loose files list
	} else {
		addProgressLog(`\n✗ ERRO: ${result.error}`);
		modalCloseBtn.style.display = 'block';
		showStatus('error', `Erro ao baixar: ${result.error}`);
	}
}

// Load loose files on startup
loadConfig();
loadLooseFiles();

// Load Git versions
loadGitVersionsBtn.addEventListener('click', async () => {
	const repoPath = gitVersionsRepoPath.value.trim();
	if (!repoPath) {
		showStatus('error', 'Informe o caminho do repositório Git');
		return;
	}

	showLoading();
	const result = await window.electronAPI.listGitVersions(repoPath);
	hideLoading();

	if (result.success) {
		displayGitFiles(result.files);
		gitVersionsSection.style.display = 'block';
		gitFileDetailsSection.style.display = 'none';
		showStatus('success', `${result.files.length} arquivos encontrados na main`);
	} else {
		showStatus('error', `Erro: ${result.error}`);
		gitVersionsSection.style.display = 'none';
	}
});

function displayGitFiles(files) {
	gitVersionsList.innerHTML = '';

	if (files.length === 0) {
		gitVersionsList.innerHTML = '<p style="text-align: center; color: #999;">Nenhum arquivo encontrado na main</p>';
		return;
	}

	files.forEach(file => {
		const itemDiv = document.createElement('div');
		itemDiv.className = 'file-item';
		itemDiv.style.cursor = 'pointer';

		const nameSpan = document.createElement('span');
		nameSpan.className = 'file-name';
		nameSpan.textContent = file.name;
		nameSpan.style.color = '#4f46e5';
		nameSpan.style.textDecoration = 'underline';

		itemDiv.appendChild(nameSpan);
		itemDiv.onclick = () => selectGitFile(file.name);

		gitVersionsList.appendChild(itemDiv);
	});
}

function selectGitFile(fileName) {
	selectedGitFile = fileName;
	gitFileDetailsTitle.textContent = `Detalhes: ${fileName}`;
	gitFileDetailsSection.style.display = 'block';
	gitFileDetailsList.innerHTML = '<p style="text-align: center; color: #999;">Clique em "Listar Tags" ou "Listar Commits"</p>';
}

// List tags for selected file
listTagsBtn.addEventListener('click', async () => {
	if (!selectedGitFile) {
		showStatus('error', 'Selecione um arquivo primeiro');
		return;
	}

	const repoPath = gitVersionsRepoPath.value.trim();
	showLoading();
	const result = await window.electronAPI.getFileTags(repoPath, selectedGitFile);
	hideLoading();

	if (result.success) {
		displayGitTags(result.tags, result.currentTag);
	} else {
		showStatus('error', `Erro: ${result.error}`);
	}
});

function displayGitTags(tags, currentTag) {
	gitFileDetailsList.innerHTML = '';

	if (tags.length === 0) {
		gitFileDetailsList.innerHTML = '<p style="text-align: center; color: #999;">Nenhuma tag encontrada</p>';
		return;
	}

	tags.forEach(tag => {
		const itemDiv = document.createElement('div');
		itemDiv.className = 'file-item';

		const nameSpan = document.createElement('span');
		nameSpan.className = 'file-name';
		nameSpan.textContent = tag.name;

		if (tag.name === currentTag) {
			const mainBadge = document.createElement('span');
			mainBadge.textContent = ' (Main)';
			mainBadge.style.color = '#10b981';
			mainBadge.style.fontWeight = 'bold';
			mainBadge.style.fontSize = '12px';
			nameSpan.appendChild(mainBadge);
			nameSpan.style.textDecoration = 'underline';
			nameSpan.style.textDecorationColor = '#10b981';
		}

		itemDiv.appendChild(nameSpan);
		gitFileDetailsList.appendChild(itemDiv);
	});
}

// List commits for selected file
listCommitsBtn.addEventListener('click', async () => {
	if (!selectedGitFile) {
		showStatus('error', 'Selecione um arquivo primeiro');
		return;
	}

	const repoPath = gitVersionsRepoPath.value.trim();
	showLoading();
	const result = await window.electronAPI.getFileCommits(repoPath, selectedGitFile);
	hideLoading();

	if (result.success) {
		displayGitCommits(result.commits);
	} else {
		showStatus('error', `Erro: ${result.error}`);
	}
});

function displayGitCommits(commits) {
	gitFileDetailsList.innerHTML = '';

	if (commits.length === 0) {
		gitFileDetailsList.innerHTML = '<p style="text-align: center; color: #999;">Nenhum commit encontrado</p>';
		return;
	}

	commits.forEach(commit => {
		const itemDiv = document.createElement('div');
		itemDiv.className = 'file-item';

		const nameSpan = document.createElement('span');
		nameSpan.className = 'file-name';
		nameSpan.textContent = commit.message;

		const metaSpan = document.createElement('span');
		metaSpan.className = 'file-meta';
		metaSpan.textContent = commit.hash.substring(0, 8) + ' | ' + commit.date;

		itemDiv.appendChild(nameSpan);
		itemDiv.appendChild(metaSpan);
		gitFileDetailsList.appendChild(itemDiv);
	});
}
