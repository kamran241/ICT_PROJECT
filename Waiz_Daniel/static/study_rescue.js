const baseUrl = "/study-rescue";

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (!response.ok) {
    let message = "The request could not be completed.";
    try {
      const body = await response.json();
      message = body.error || message;
    } catch (_) {}
    throw new Error(message);
  }
  if (response.status === 204) return null;
  return response.json();
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.setTimeout(() => toast.classList.remove("visible"), 2200);
}

let uploadedFiles = [];
let selectedFileIds = new Set();
let currentFileId = null;
let latestQuizContext = "";

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value == null ? "" : String(value);
  return element.innerHTML;
}

function remainingHours(topics) {
  return topics.reduce((total, topic) => {
    return total + Math.max(0, Number(topic.estimated_hours) - Number(topic.completed_hours));
  }, 0);
}

function renderDashboard(data) {
  const profile = data.profile || {};
  document.querySelector("#student-name").value = profile.student_name || "";
  document.querySelector("#course-name").value = profile.course_name || "";
  document.querySelector("#exam-date").value = profile.exam_date || "";
  document.querySelector("#study-hours").value = profile.study_hours_per_week || 10;
  document.querySelector("#welcome-text").textContent =
    profile.student_name ? `Recovery plan for ${profile.student_name}` : "Build a clear recovery plan for every remaining topic.";
  document.querySelector("#remaining-hours").textContent =
    `${remainingHours(data.topics || []).toFixed(1)}h`;

  const topicList = document.querySelector("#topic-list");
  topicList.innerHTML = (data.topics || []).map((topic) => {
    const estimated = Number(topic.estimated_hours);
    const completed = Number(topic.completed_hours);
    const percent = estimated > 0 ? Math.min(100, (completed / estimated) * 100) : 0;
    return `
      <tr>
        <td><strong>${escapeHtml(topic.name)}</strong></td>
        <td>I${topic.importance} / D${topic.difficulty}</td>
        <td class="progress">
          <div class="progress-row">
            <div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div>
            <input class="topic-progress" type="number" min="0" step="0.5" value="${completed}" data-topic-id="${topic.id}" aria-label="Completed hours for ${escapeHtml(topic.name)}">
          </div>
        </td>
        <td>${topic.deadline ? escapeHtml(topic.deadline) : "-"}</td>
        <td><button class="delete-button" type="button" data-delete-topic="${topic.id}">Delete</button></td>
      </tr>`;
  }).join("") || `<tr><td colspan="5">No syllabus topics yet.</td></tr>`;

  const scheduleList = document.querySelector("#schedule-list");
  scheduleList.innerHTML = (data.schedule || []).map((item) => `
    <article class="schedule-card">
      <strong>${escapeHtml(item.topic_name)}</strong>
      <span>${escapeHtml(item.session_date)} · Priority ${item.priority_score}</span>
      <span class="hours">${Number(item.allocated_hours).toFixed(1)} hours</span>
    </article>`).join("") ||
    `<div class="empty-state">Add unfinished topics or recalculate to build a recovery schedule.</div>`;
}

async function loadDashboard() {
  try {
    const data = await api("/api/dashboard");
    renderDashboard(data);
  } catch (error) {
    showToast(error.message);
  }
}

function renderFiles() {
  const filesList = document.querySelector("#files-list");
  filesList.innerHTML = uploadedFiles.map((file) => `
    <div class="file-row">
      <label>
        <input type="checkbox" data-select-file="${file.id}" ${selectedFileIds.has(file.id) ? "checked" : ""}>
        <span>${escapeHtml(file.original_filename)}</span>
      </label>
      <button type="button" data-view-file="${file.id}">View</button>
    </div>`).join("") || `<div class="empty-state">No uploads yet. Add your notes or syllabus above.</div>`;
  document.querySelector("#generate-prep").disabled = selectedFileIds.size === 0;
}

function renderPreparationItems(items) {
  const list = document.querySelector("#preparation-list");
  list.innerHTML = items.map((item) => `
    <article class="preparation-item">
      ${item.source_filename ? `<span class="preparation-source">${escapeHtml(item.source_filename)}</span>` : ""}
      <strong>${escapeHtml(item.title)}</strong>
      <p>${escapeHtml(item.description)}</p>
    </article>`).join("") ||
    `<p class="empty-state">No preparation items yet. Check uploads and generate items from them.</p>`;
}

function showQuizGrade(message) {
  const result = document.querySelector("#quiz-grade-result");
  result.replaceChildren();
  for (const line of String(message || "").split("\n").filter(Boolean)) {
    const item = document.createElement("div");
    item.className = "quiz-grade-line";
    if (/^\s*\d+\.\s+RIGHT\b/i.test(line)) {
      item.classList.add("is-correct");
    } else if (/^\s*\d+\.\s+WRONG\b|^\s*\d+\.\s+NOT ANSWERED\b/i.test(line)) {
      item.classList.add("is-incorrect");
    } else if (/^\s*Score:/i.test(line)) {
      item.classList.add("is-score");
    }
    item.textContent = line;
    result.append(item);
  }
  result.hidden = false;
  result.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function loadPreparationItems(fileId) {
  const data = await api(`/api/files/${fileId}/preparation`);
  const file = uploadedFiles.find((item) => item.id === fileId);
  renderPreparationItems((data.items || []).map((item) => ({
    ...item,
    source_filename: file ? file.original_filename : "",
  })));
}

async function viewFile(fileId) {
  const data = await api(`/api/files/${fileId}`);
  const file = data.file;
  currentFileId = file.id;
  document.querySelector("#note-title").textContent = file.original_filename;
  document.querySelector("#open-original").href = file.preview_url;
  document.querySelector("#open-original").hidden = false;

  const image = document.querySelector("#note-image");
  const isImage = [".png", ".jpg", ".jpeg", ".webp"].includes(file.extension);
  image.hidden = !isImage;
  image.src = isImage ? file.preview_url : "";
  document.querySelector("#note-content").textContent = data.extracted_text ||
    (isImage
      ? "No text is extracted from images. Select this image and ask Study AI to analyze it."
      : "No readable text was extracted from this upload.");
  await loadPreparationItems(file.id);
}

async function loadFiles(preferredFileId = null) {
  const data = await api("/api/files");
  uploadedFiles = data.files || [];
  const availableIds = new Set(uploadedFiles.map((file) => file.id));
  selectedFileIds = new Set([...selectedFileIds].filter((fileId) => availableIds.has(fileId)));
  if (preferredFileId && availableIds.has(preferredFileId)) {
    selectedFileIds.add(preferredFileId);
  }
  if (selectedFileIds.size === 0 && uploadedFiles.length > 0) {
    selectedFileIds.add(uploadedFiles[0].id);
  }
  renderFiles();

  if (preferredFileId && availableIds.has(preferredFileId)) {
    await viewFile(preferredFileId);
  } else if (currentFileId && availableIds.has(currentFileId)) {
    await viewFile(currentFileId);
  } else if (uploadedFiles.length > 0) {
    await viewFile(uploadedFiles[0].id);
  }
}

document.querySelector("#upload-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = document.querySelector("#upload-input");
  const submitButton = event.currentTarget.querySelector("button[type=submit]");
  const filesToUpload = Array.from(input.files || []);
  if (filesToUpload.length === 0) {
    showToast("Choose at least one file to upload.");
    return;
  }

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.textContent = "Uploading...";
  let latestUploadedId = null;
  try {
    for (const file of filesToUpload) {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(`${baseUrl}/api/files`, { method: "POST", body });
      let result;
      try {
        result = await response.json();
      } catch (_) {
        throw new Error(`The upload failed (HTTP ${response.status}).`);
      }
      if (!response.ok) throw new Error(result.error || "The upload could not be completed.");
      latestUploadedId = result.file.id;
    }
    input.value = "";
    uploadHint.textContent = originalUploadHint;
    await loadFiles(latestUploadedId);
    showToast("Upload complete");
  } catch (error) {
    showToast(error.message);
    if (latestUploadedId) await loadFiles(latestUploadedId);
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButton.textContent = "Upload files";
  }
});

const uploadForm = document.querySelector("#upload-form");
const uploadInput = document.querySelector("#upload-input");
const uploadHint = uploadForm.querySelector(".upload-hint");
const originalUploadHint = uploadHint.textContent;

uploadForm.addEventListener("dragenter", (event) => {
  event.preventDefault();
  uploadForm.classList.add("is-dragging");
});

uploadForm.addEventListener("dragover", (event) => {
  event.preventDefault();
  uploadForm.classList.add("is-dragging");
});

uploadForm.addEventListener("dragleave", (event) => {
  if (!uploadForm.contains(event.relatedTarget)) {
    uploadForm.classList.remove("is-dragging");
  }
});

uploadForm.addEventListener("drop", (event) => {
  event.preventDefault();
  uploadForm.classList.remove("is-dragging");
  if (!event.dataTransfer || event.dataTransfer.files.length === 0) return;
  uploadInput.files = event.dataTransfer.files;
  const count = event.dataTransfer.files.length;
  uploadHint.textContent = `${count} file${count === 1 ? "" : "s"} ready to upload.`;
});

uploadInput.addEventListener("change", () => {
  const count = uploadInput.files.length;
  uploadHint.textContent = count
    ? `${count} file${count === 1 ? "" : "s"} selected. Drop more here or upload.`
    : originalUploadHint;
});

document.querySelector("#files-list").addEventListener("change", (event) => {
  if (!event.target.matches("[data-select-file]")) return;
  const fileId = Number(event.target.dataset.selectFile);
  if (event.target.checked) {
    selectedFileIds.add(fileId);
  } else {
    selectedFileIds.delete(fileId);
  }
  document.querySelector("#generate-prep").disabled = selectedFileIds.size === 0;
  latestQuizContext = "";
  document.querySelector("#grade-quiz").disabled = true;
  document.querySelector("#quiz-grade-result").hidden = true;
});

document.querySelector("#files-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-view-file]");
  if (!button) return;
  try {
    await viewFile(Number(button.dataset.viewFile));
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#generate-prep").addEventListener("click", async () => {
  const fileIds = [...document.querySelectorAll("[data-select-file]:checked")]
    .map((input) => Number(input.dataset.selectFile));
  if (fileIds.length === 0) {
    showToast("Check at least one upload first.");
    return;
  }
  const button = document.querySelector("#generate-prep");
  button.disabled = true;
  button.classList.add("is-loading");
  button.textContent = "Preparing...";
  document.querySelector("#preparation-list").textContent = "Generating preparation items...";
  try {
    const data = await api("/api/preparation/generate", {
      method: "POST",
      body: JSON.stringify({ file_ids: fileIds }),
    });
    renderPreparationItems(data.items || []);
    const status = document.querySelector("#prep-status");
    const details = [
      data.provider ? `Preparation generated by ${data.provider}.` : "",
      ...(data.warnings || []),
    ].filter(Boolean);
    status.textContent = details.join("\n");
    status.hidden = details.length === 0;
    showToast("Preparation items updated");
  } catch (error) {
    document.querySelector("#preparation-list").textContent = error.message;
    showToast(error.message);
  } finally {
    button.disabled = false;
    button.classList.remove("is-loading");
    button.textContent = "Generate / update for checked uploads";
  }
});

async function runStudyAI(mode, grading = false, actionButton = null) {
  const gradeButton = document.querySelector("#grade-quiz");
  const fileIds = [...document.querySelectorAll("[data-select-file]:checked")]
    .map((input) => Number(input.dataset.selectFile));
  if (fileIds.length === 0) {
    const message = "Select at least one note or image first.";
    if (grading) showQuizGrade(message);
    else showToast(message);
    return;
  }
  if (grading && !latestQuizContext) {
    showQuizGrade("Generate a quiz before submitting answers.");
    return;
  }
  if (grading && !document.querySelector("#quiz-answers").value.trim()) {
    showQuizGrade("Enter your answers before asking Study AI to grade them.");
    return;
  }
  if (mode === "quiz" && !grading) {
    latestQuizContext = "";
    document.querySelector("#grade-quiz").disabled = true;
  }

  const answerBox = document.querySelector("#ai-output");
  const providerStatus = document.querySelector("#ai-provider-status");
  providerStatus.hidden = true;
  if (grading) {
    gradeButton.disabled = true;
    gradeButton.classList.add("is-loading");
    gradeButton.textContent = "Grading...";
    showQuizGrade("Checking your answers against the selected notes...");
  } else {
    if (actionButton) {
      actionButton.disabled = true;
      actionButton.classList.add("is-loading");
    }
    answerBox.textContent = "Study AI is working...";
    if (mode === "quiz") {
      document.querySelector("#quiz-grade-result").hidden = true;
    }
  }
  try {
    const data = await api("/api/ai", {
      method: "POST",
      body: JSON.stringify({
        mode,
        file_ids: fileIds,
        message: grading
          ? document.querySelector("#quiz-answers").value
          : document.querySelector("#ai-prompt").value,
        quiz_context: grading ? latestQuizContext : "",
      }),
    });
    if (grading) {
      showQuizGrade(data.answer);
    } else {
      answerBox.textContent = data.answer;
    }
    const details = [
      data.provider ? `Answered by ${data.provider}.` : "",
      ...(data.warnings || []),
    ].filter(Boolean);
    providerStatus.textContent = details.join("\n");
    providerStatus.hidden = details.length === 0;
    if (mode === "quiz" && !grading) {
      latestQuizContext = data.quiz_context || data.answer;
      gradeButton.disabled = false;
    }
  } catch (error) {
    if (grading) showQuizGrade(`Could not grade your answers: ${error.message}`);
    else answerBox.textContent = error.message;
  } finally {
    if (actionButton) {
      actionButton.disabled = false;
      actionButton.classList.remove("is-loading");
    }
    if (grading) {
      gradeButton.classList.remove("is-loading");
      gradeButton.textContent = "Grade my answers";
      gradeButton.disabled =
        !latestQuizContext || !document.querySelector("#quiz-answers").value.trim();
    }
  }
}

document.querySelectorAll("[data-ai-mode]").forEach((button) => {
  button.addEventListener("click", () => runStudyAI(button.dataset.aiMode, false, button));
});

document.querySelector("#grade-quiz").addEventListener("click", () => runStudyAI("quiz", true));

document.querySelector("#quiz-answers").addEventListener("input", (event) => {
  const button = document.querySelector("#grade-quiz");
  button.disabled = !latestQuizContext || !event.target.value.trim();
});

document.querySelector("#profile-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const data = await api("/api/profile", {
      method: "POST",
      body: JSON.stringify({
        student_name: document.querySelector("#student-name").value,
        course_name: document.querySelector("#course-name").value,
        exam_date: document.querySelector("#exam-date").value,
        study_hours_per_week: document.querySelector("#study-hours").value,
      }),
    });
    await loadDashboard();
    showToast("Profile saved");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#topic-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await api("/api/topics", {
      method: "POST",
      body: JSON.stringify({
        name: document.querySelector("#topic-name").value,
        importance: document.querySelector("#topic-importance").value,
        difficulty: document.querySelector("#topic-difficulty").value,
        estimated_hours: document.querySelector("#topic-hours").value,
        deadline: document.querySelector("#topic-deadline").value,
      }),
    });
    event.target.reset();
    await loadDashboard();
    showToast("Topic added");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#topic-list").addEventListener("change", async (event) => {
  if (!event.target.matches(".topic-progress")) return;
  const topicId = event.target.dataset.topicId;
  try {
    await api(`/api/topics/${topicId}`, {
      method: "PUT",
      body: JSON.stringify({ completed_hours: event.target.value }),
    });
    await loadDashboard();
    showToast("Progress updated");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#topic-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete-topic]");
  if (!button) return;
  try {
    await api(`/api/topics/${button.dataset.deleteTopic}`, { method: "DELETE" });
    await loadDashboard();
    showToast("Topic deleted");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#recalculate-button").addEventListener("click", async () => {
  try {
    const data = await api("/api/recalculate", {
      method: "POST",
      body: JSON.stringify({}),
    });
    renderDashboard(data);
    showToast("Recovery schedule recalculated");
  } catch (error) {
    showToast(error.message);
  }
});

loadFiles().catch((error) => showToast(error.message));
loadDashboard();
