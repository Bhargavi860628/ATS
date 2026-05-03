"""
HR Interview Scheduling Module
Handles all HR interview scheduling, management, and tracking functionality
"""

from datetime import datetime
import uuid

class HRInterviewScheduler:
    def __init__(self):
        # Dedicated storage for HR interviews
        self.hr_interviews = []
        self.interview_types = [
            "HR Discussion",
            "Cultural Fit Interview",
            "Behavioral Assessment",
            "Compensation Discussion",
            "Final HR Round"
        ]
    
    def schedule_hr_interview(self, candidate_id, job_id, date, time, interview_type="HR Discussion", notes=""):
        """Schedule a new HR interview"""
        if not candidate_id or not job_id or not date:
            return {"error": "Missing required fields"}, 400
            
        hr_interview = {
            "id": str(uuid.uuid4()),
            "candidate_id": candidate_id,
            "job_id": job_id,
            "date": date,
            "time": time or "10:00 AM",
            "type": interview_type,
            "notes": notes,
            "status": "Scheduled",
            "created_at": datetime.now().isoformat(),
            "interviewer": "",
            "feedback": None,
            "rating": None
        }
        
        self.hr_interviews.append(hr_interview)
        return {"message": "HR Interview scheduled successfully", "interview_id": hr_interview["id"]}, 201
    
    def get_hr_interviews(self, candidate_id=None, job_id=None):
        """Get HR interviews with optional filtering"""
        interviews = self.hr_interviews
        
        if candidate_id:
            interviews = [i for i in interviews if i["candidate_id"] == candidate_id]
        
        if job_id:
            interviews = [i for i in interviews if i["job_id"] == job_id]
            
        return interviews
    
    def get_hr_interview_by_id(self, interview_id):
        """Get specific HR interview by ID"""
        for interview in self.hr_interviews:
            if interview["id"] == interview_id:
                return interview
        return None
    
    def update_hr_interview(self, interview_id, updates):
        """Update HR interview details"""
        for i, interview in enumerate(self.hr_interviews):
            if interview["id"] == interview_id:
                self.hr_interviews[i].update(updates)
                return {"message": "HR Interview updated successfully"}, 200
        return {"error": "Interview not found"}, 404
    
    def cancel_hr_interview(self, interview_id):
        """Cancel an HR interview"""
        for i, interview in enumerate(self.hr_interviews):
            if interview["id"] == interview_id:
                self.hr_interviews[i]["status"] = "Cancelled"
                return {"message": "HR Interview cancelled"}, 200
        return {"error": "Interview not found"}, 404
    
    def add_hr_feedback(self, interview_id, feedback, rating, interviewer_name):
        """Add feedback for completed HR interview"""
        for i, interview in enumerate(self.hr_interviews):
            if interview["id"] == interview_id:
                self.hr_interviews[i]["feedback"] = feedback
                self.hr_interviews[i]["rating"] = rating
                self.hr_interviews[i]["interviewer"] = interviewer_name
                self.hr_interviews[i]["status"] = "Completed"
                return {"message": "HR Feedback added successfully"}, 200
        return {"error": "Interview not found"}, 404
    
    def get_upcoming_hr_interviews(self):
        """Get all upcoming HR interviews"""
        today = datetime.now().date().isoformat()
        upcoming = [
            interview for interview in self.hr_interviews
            if interview["date"] >= today and interview["status"] == "Scheduled"
        ]
        return sorted(upcoming, key=lambda x: (x["date"], x["time"]))
    
    def get_hr_interview_stats(self):
        """Get statistics for HR interviews"""
        total = len(self.hr_interviews)
        scheduled = len([i for i in self.hr_interviews if i["status"] == "Scheduled"])
        completed = len([i for i in self.hr_interviews if i["status"] == "Completed"])
        cancelled = len([i for i in self.hr_interviews if i["status"] == "Cancelled"])
        
        return {
            "total": total,
            "scheduled": scheduled,
            "completed": completed,
            "cancelled": cancelled,
            "completion_rate": round((completed / total * 100) if total > 0 else 0, 2)
        }

# Global instance
hr_scheduler = HRInterviewScheduler()
