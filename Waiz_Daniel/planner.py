from datetime import date, timedelta


def remaining_study_hours(topic):
    estimated = max(0.0, float(topic.get("estimated_hours", 0)))
    completed = max(0.0, float(topic.get("completed_hours", 0)))
    return max(0.0, estimated - completed)


def calculate_topic_priority(topic, exam_date=None):
    importance = max(1, min(5, int(topic.get("importance", 3))))
    difficulty = max(1, min(5, int(topic.get("difficulty", 3))))
    base_score = (importance * 2.0) + (difficulty * 1.5)

    deadline = topic.get("deadline")
    if deadline:
        try:
            deadline_date = date.fromisoformat(str(deadline))
            days_left = max(0, (deadline_date - date.today()).days)
            base_score += max(0.0, 5.0 - (days_left * 0.25))
        except ValueError:
            pass
    elif exam_date:
        try:
            exam = date.fromisoformat(str(exam_date))
            days_left = max(0, (exam - date.today()).days)
            base_score += max(0.0, 3.0 - (days_left * 0.15))
        except ValueError:
            pass

    remaining = remaining_study_hours(topic)
    if remaining == 0:
        return 0.0
    return round(base_score + min(remaining, 10.0) * 0.2, 2)


def build_schedule(profile, topics, available_hours=None):
    if available_hours is not None:
        total_hours = max(0.0, float(available_hours))
    else:
        total_hours = max(0.0, float(profile.get("study_hours_per_week", 10)))

    incomplete = [
        topic
        for topic in topics
        if topic.get("status") != "complete"
        and remaining_study_hours(topic) > 0
    ]
    scored = [
        (
            topic,
            calculate_topic_priority(topic, profile.get("exam_date")),
        )
        for topic in incomplete
    ]
    scored.sort(key=lambda item: (-item[1], item[0]["id"]))

    total_remaining = sum(remaining_study_hours(topic) for topic in incomplete)
    total_score = sum(score for _, score in scored)
    if total_score <= 0:
        return []

    allocation_budget = min(total_hours, total_remaining)
    schedule = []
    start_date = date.today()
    day_index = 0
    for topic, score in scored:
        remaining = remaining_study_hours(topic)
        if allocation_budget <= 0:
            break

        proportional = allocation_budget * (score / total_score)
        allocated = round(min(remaining, proportional), 2)
        if allocated <= 0:
            allocated = round(min(remaining, 0.5), 2)
        if allocated <= 0:
            continue

        schedule.append(
            {
                "topic_id": topic["id"],
                "topic_name": topic["name"],
                "allocated_hours": allocated,
                "session_date": (start_date + timedelta(days=day_index)).isoformat(),
                "priority_score": score,
                "remaining_hours": round(remaining, 2),
            }
        )
        allocation_budget = max(0.0, allocation_budget - allocated)
        day_index += 1
    return schedule


def dynamically_reschedule(profile, topics, completed_hours=None):
    adjusted_topics = []
    for topic in topics:
        copy = dict(topic)
        remaining = remaining_study_hours(copy)
        if remaining <= 0:
            copy["status"] = "complete"
        elif completed_hours is not None:
            reduction = max(0.0, float(completed_hours))
            copy["completed_hours"] = min(
                float(copy["estimated_hours"]),
                float(copy["completed_hours"]) + reduction,
            )
            if remaining_study_hours(copy) <= 0:
                copy["status"] = "complete"
            else:
                copy["status"] = "behind"
        adjusted_topics.append(copy)

    available = float(profile.get("study_hours_per_week", 10))
    return build_schedule(profile, adjusted_topics, available)
