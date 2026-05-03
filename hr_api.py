"""
HR Interview API Routes
Dedicated endpoints for HR interview scheduling and management
"""

from flask import Blueprint, request, jsonify
from hr_interviews import hr_scheduler

hr_bp = Blueprint('hr_interviews', __name__, url_prefix='/api/hr')

@hr_bp.route('/schedule', methods=['POST'])
def schedule_hr_interview():
    """Schedule a new HR interview"""
    data = request.json
    candidate_id = data.get('candidate_id')
    job_id = data.get('job_id')
    date = data.get('date')
    time = data.get('time')
    interview_type = data.get('type', 'HR Discussion')
    notes = data.get('notes', '')
    
    result, status_code = hr_scheduler.schedule_hr_interview(
        candidate_id, job_id, date, time, interview_type, notes
    )
    
    if status_code == 201:
        # Update main application status
        try:
            from app import applications
            for app_record in applications:
                if app_record['candidate_id'] == candidate_id and app_record['job_id'] == job_id:
                    app_record['status'] = "Interviews"
                    break
        except ImportError:
            pass
            
    return jsonify(result), status_code

@hr_bp.route('/interviews', methods=['GET'])
def get_hr_interviews():
    """Get all HR interviews with optional filtering"""
    candidate_id = request.args.get('candidate_id')
    job_id = request.args.get('job_id')
    
    interviews = hr_scheduler.get_hr_interviews(candidate_id, job_id)
    return jsonify(interviews), 200

@hr_bp.route('/interviews/<interview_id>', methods=['GET'])
def get_hr_interview(interview_id):
    """Get specific HR interview by ID"""
    interview = hr_scheduler.get_hr_interview_by_id(interview_id)
    if interview:
        return jsonify(interview), 200
    return jsonify({"error": "Interview not found"}), 404

@hr_bp.route('/interviews/<interview_id>', methods=['PUT'])
def update_hr_interview(interview_id):
    """Update HR interview details"""
    data = request.json
    result, status_code = hr_scheduler.update_hr_interview(interview_id, data)
    return jsonify(result), status_code

@hr_bp.route('/interviews/<interview_id>/cancel', methods=['POST'])
def cancel_hr_interview(interview_id):
    """Cancel an HR interview"""
    result, status_code = hr_scheduler.cancel_hr_interview(interview_id)
    return jsonify(result), status_code

@hr_bp.route('/interviews/<interview_id>/feedback', methods=['POST'])
def add_hr_feedback(interview_id):
    """Add feedback for HR interview"""
    data = request.json
    feedback = data.get('feedback')
    rating = data.get('rating')
    interviewer_name = data.get('interviewer_name')
    
    if not feedback or not rating or not interviewer_name:
        return jsonify({"error": "Missing required fields"}), 400
    
    result, status_code = hr_scheduler.add_hr_feedback(
        interview_id, feedback, rating, interviewer_name
    )
    return jsonify(result), status_code

@hr_bp.route('/upcoming', methods=['GET'])
def get_upcoming_hr_interviews():
    """Get all upcoming HR interviews"""
    interviews = hr_scheduler.get_upcoming_hr_interviews()
    return jsonify(interviews), 200

@hr_bp.route('/stats', methods=['GET'])
def get_hr_interview_stats():
    """Get HR interview statistics"""
    stats = hr_scheduler.get_hr_interview_stats()
    return jsonify(stats), 200

@hr_bp.route('/types', methods=['GET'])
def get_interview_types():
    """Get available HR interview types"""
    return jsonify({"types": hr_scheduler.interview_types}), 200

@hr_bp.route('/ready-candidates', methods=['GET'])
def get_ready_candidates():
    """Get candidates who are ready for HR interviews (in Assessment stage)"""
    try:
        from app import applications, candidates, jobs
        ready = []
        for app_record in applications:
            if app_record.get('status') == "Assessment":
                c_id = app_record['candidate_id']
                j_id = app_record['job_id']
                cand = candidates.get(c_id)
                job = next((j for j in jobs if j['id'] == j_id), None)
                if cand and job:
                    ready.append({
                        "candidate_id": c_id,
                        "candidate_name": cand['name'],
                        "job_id": j_id,
                        "job_title": job['title'],
                        "company": job['company']
                    })
        return jsonify(ready), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
