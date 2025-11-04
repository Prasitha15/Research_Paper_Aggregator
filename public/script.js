const form = document.getElementById('paperForm');
const papersList = document.getElementById('papersList');
const cancelEditBtn = document.getElementById('cancelEdit');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');
const formMessage = document.getElementById('formMessage');
let editId = null;

function showMessage(msg, color='green') {
  formMessage.textContent = msg;
  formMessage.style.color = color;
  setTimeout(() => formMessage.textContent = '', 3000);
}

function validateInput(input, message) {
  const errorMsg = input.nextElementSibling;
  if (!input.value.trim()) {
    errorMsg.textContent = message;
    errorMsg.style.display = 'block';
    return false;
  } else {
    errorMsg.textContent = '';
    errorMsg.style.display = 'none';
    return true;
  }
}

// Fetch and display papers
async function fetchPapers() {
  let papers = await (await fetch('/api/papers')).json();

  const query = searchInput.value.toLowerCase();
  papers = papers.filter(p =>
    p.title.toLowerCase().includes(query) ||
    p.topic.toLowerCase().includes(query) ||
    p.authors.toLowerCase().includes(query)
  );

  const sortBy = sortSelect.value;
  switch (sortBy) {
    case 'year':
      papers.sort((a, b) => b.year - a.year);
      break;
    case 'downloads':
      papers.sort((a, b) => b.downloads - a.downloads);
      break;
    case 'titleAsc':
      papers.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case 'titleDesc':
      papers.sort((a, b) => b.title.localeCompare(a.title));
      break;
    case 'authorAsc':
      papers.sort((a, b) => a.authors.localeCompare(b.authors));
      break;
    case 'authorDesc':
      papers.sort((a, b) => b.authors.localeCompare(a.authors));
      break;
    case 'topicAsc':
      papers.sort((a, b) => a.topic.localeCompare(b.topic));
      break;
    case 'topicDesc':
      papers.sort((a, b) => b.topic.localeCompare(a.topic));
      break;
  }

  papersList.innerHTML = '';
  papers.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.title}</td>
      <td>${p.authors}</td>
      <td>${p.year}</td>
      <td>${p.topic}</td>
      <td>${p.downloads} <button class="download-btn">⬇</button></td>
      <td class="actions">
        <button class="edit-btn">✏️</button>
        <a href="${p.filePath}" target="_blank"><button class="view-btn">📄</button></a>
        <button class="delete-btn">🗑️</button>
      </td>
    `;
    tr.querySelector('.edit-btn').onclick = () => startEdit(p);
    tr.querySelector('.delete-btn').onclick = () => deletePaper(p._id);
    tr.querySelector('.download-btn').onclick = () => incrementDownload(p);
    papersList.appendChild(tr);
  });
}

// Download all papers as CSV
async function downloadCsv() {
  try {
    const response = await fetch('http://localhost:3000/api/download-csv');
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.message || 'Failed to generate CSV');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'papers_export.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (err) {
    alert('⚠️ ' + err.message);
  }
}

document.getElementById('downloadCsvBtn').addEventListener('click', downloadCsv);

// Add or Update Paper
form.onsubmit = async e => {
  e.preventDefault();

  const isTitleValid = validateInput(form.title, 'Title is required');
  const isAuthorsValid = validateInput(form.authors, 'Authors required');
  const isYearValid = validateInput(form.year, 'Year required');
  const isTopicValid = validateInput(form.topic, 'Topic required');
  if (!isTitleValid || !isAuthorsValid || !isYearValid || !isTopicValid) return;

  const formData = new FormData(form);

  if (editId) {
    await fetch(`/api/papers/${editId}`, {
      method: 'PUT',
      body: formData
    });
    showMessage('✅ Paper updated');
    editId = null;
    cancelEditBtn.style.display = 'none';
  } else {
    await fetch('/api/papers', { method: 'POST', body: formData });
    showMessage('✅ Paper added');
  }

  form.reset();
  fetchPapers();
};

// Edit mode
function startEdit(p) {
  editId = p._id;
  form.title.value = p.title;
  form.authors.value = p.authors;
  form.year.value = p.year;
  form.topic.value = p.topic;
  cancelEditBtn.style.display = 'inline';
  showMessage('✏️ Edit mode', 'orange');
}

// Cancel edit
cancelEditBtn.onclick = () => {
  if (confirm('Cancel editing?')) {
    editId = null;
    form.reset();
    cancelEditBtn.style.display = 'none';
    showMessage('❌ Edit cancelled', 'gray');
  }
};

// Delete paper
async function deletePaper(id) {
  if (confirm('Are you sure?')) {
    await fetch(`/api/papers/${id}`, { method: 'DELETE' });
    showMessage('🗑️ Paper deleted');
    fetchPapers();
  }
}

// Increment downloads
async function incrementDownload(p) {
  await fetch(`/api/papers/${p._id}/download`, { method: 'PATCH' });
  showMessage('⬇ Download incremented');
  fetchPapers();
}

searchInput.oninput = fetchPapers;
sortSelect.onchange = fetchPapers;
fetchPapers();
