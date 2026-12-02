from datetime import datetime, timezone
from bson import ObjectId
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from pymongo import ReturnDocument

from config.mongodb import get_db, serialize_doc, serialize_docs
from config.auth import IsShelter

def _get_shelter_match_criteria(db, user):
    """
    Robust resolver that matches shelter pets, applications, and visits across
    user ID, shelter document ID, and shelter name to ensure complete visibility.
    """
    user_id_str = str(user.id)
    ids_to_match = [user_id_str]
    if ObjectId.is_valid(user_id_str):
        ids_to_match.append(ObjectId(user_id_str))
        
    shelter_doc = db.shelters.find_one({'user_id': user_id_str})
    if shelter_doc:
        s_id_str = str(shelter_doc['_id'])
        ids_to_match.append(s_id_str)
        if ObjectId.is_valid(s_id_str):
            ids_to_match.append(ObjectId(s_id_str))

    shelter_name = getattr(user, 'name', '') or (shelter_doc.get('shelter_name') if shelter_doc else '')
    
    # Pet query criteria
    pet_query_or = [{'shelter_id': {'$in': ids_to_match}}]
    if shelter_name:
        pet_query_or.append({'shelter_name': {'$regex': f"^{shelter_name}$", '$options': 'i'}})
        
    # Find all pets that belong to this shelter
    shelter_pets = list(db.pets.find({'$or': pet_query_or}, {'_id': 1}))
    pet_ids = []
    for sp in shelter_pets:
        pet_ids.append(str(sp['_id']))
        if ObjectId.is_valid(str(sp['_id'])):
            pet_ids.append(ObjectId(str(sp['_id'])))
            
    # Application / visit query criteria
    app_query_or = [
        {'shelter_id': {'$in': ids_to_match}}
    ]
    if pet_ids:
        app_query_or.append({'pet_id': {'$in': pet_ids}})
    if shelter_name:
        app_query_or.append({'shelter_name': {'$regex': f"^{shelter_name}$", '$options': 'i'}})

    return ids_to_match, pet_query_or, app_query_or, shelter_doc


@api_view(['GET'])
@permission_classes([IsShelter])
def shelter_dashboard(request):
    """
    Returns real-time MongoDB statistics and overview for the logged-in shelter:
    - total_pets
    - available_pets
    - pending_applications
    - approved_applications
    - completed_adoptions
    - recent_applications
    - pets_list
    """
    db = get_db()
    ids_to_match, pet_query_or, app_query_or, shelter_doc = _get_shelter_match_criteria(db, request.user)

    # Pets counts
    total_pets = db.pets.count_documents({'$or': pet_query_or, 'status': {'$ne': 'archived'}})
    available_pets = db.pets.count_documents({'$or': pet_query_or, 'status': 'available'})
    adopted_pets = db.pets.count_documents({'$or': pet_query_or, 'status': 'adopted'})
    pending_pets = db.pets.count_documents({'$or': pet_query_or, 'status': 'pending'})

    # Applications counts
    pending_apps = db.applications.count_documents({
        '$or': app_query_or,
        'status': {'$in': ['submitted', 'under_review']}
    })
    approved_apps = db.applications.count_documents({
        '$or': app_query_or,
        'status': 'approved'
    })
    completed_apps = db.applications.count_documents({
        '$or': app_query_or,
        'status': 'completed'
    })

    # Visits counts
    total_visits = db.visits.count_documents({'$or': app_query_or})
    upcoming_visits = db.visits.count_documents({
        '$or': app_query_or,
        'status': {'$in': ['pending', 'confirmed']}
    })

    # Recent applications
    recent_apps_cursor = db.applications.find({'$or': app_query_or}).sort('created_at', -1).limit(5)
    recent_apps = serialize_docs(recent_apps_cursor)
    for app in recent_apps:
        try:
            pet = db.pets.find_one({'_id': ObjectId(app['pet_id'])})
            app['pet_name'] = pet.get('name') if pet else 'Unknown Pet'
            app['pet_image'] = pet.get('image_url') if pet else ''
        except Exception:
            pass

    # Recent pets
    recent_pets_cursor = db.pets.find({'$or': pet_query_or, 'status': {'$ne': 'archived'}}).sort('created_at', -1).limit(6)
    recent_pets = serialize_docs(recent_pets_cursor)

    # Recent visits
    recent_visits_cursor = db.visits.find({'$or': app_query_or}).sort('created_at', -1).limit(5)
    recent_visits = serialize_docs(recent_visits_cursor)
    for v in recent_visits:
        v['visit_time'] = v.get('time_slot') or v.get('visit_time') or ''
        v['time_slot'] = v['visit_time']
        if (not v.get('pet_name') or not v.get('pet_image')) and v.get('pet_id'):
            try:
                p = db.pets.find_one({'_id': ObjectId(v['pet_id'])})
                if p:
                    if not v.get('pet_name'):
                        v['pet_name'] = p.get('name')
                    if not v.get('pet_image'):
                        v['pet_image'] = p.get('image_url') or p.get('photo_url') or ''
                    if not v.get('pet_breed'):
                        v['pet_breed'] = p.get('breed') or p.get('species')
            except Exception:
                pass

    # Shelter status and verification
    shelter_status = 'pending'
    is_verified = False
    admin_note = ''
    if shelter_doc:
        shelter_status = shelter_doc.get('status', 'pending')
        is_verified = shelter_doc.get('verified', False)
        admin_note = shelter_doc.get('admin_note', '')
    else:
        shelter_status = request.user.doc.get('status', 'pending')
        is_verified = request.user.doc.get('verified', False)

    return Response({
        'shelter_status': shelter_status,
        'verified': is_verified,
        'admin_note': admin_note,
        'stats': {
            'total_listings': total_pets,
            'available_pets': available_pets,
            'pending_pets': pending_pets,
            'adopted_pets': adopted_pets,
            'pending_applications': pending_apps,
            'approved_applications': approved_apps,
            'completed_adoptions': completed_apps,
            'total_visits': total_visits,
            'upcoming_visits': upcoming_visits,
        },
        'recent_applications': recent_apps,
        'recent_pets': recent_pets,
        'recent_visits': recent_visits
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsShelter])
def shelter_my_pets(request):
    """
    Get all pets created by this shelter, including available, pending, and adopted.
    Strictly isolated to the logged-in shelter only.
    """
    db = get_db()
    ids_to_match, pet_query_or, app_query_or, shelter_doc = _get_shelter_match_criteria(db, request.user)
    pets_cursor = db.pets.find({'$or': pet_query_or, 'status': {'$ne': 'archived'}}).sort('created_at', -1)
    pets = serialize_docs(pets_cursor)

    return Response({
        'count': len(pets),
        'pets': pets
    }, status=status.HTTP_200_OK)


@api_view(['GET', 'PUT'])
@permission_classes([IsShelter])
def shelter_profile(request):
    """
    View or update shelter profile in MongoDB.
    """
    db = get_db()
    shelter_id = request.user.id

    if request.method == 'GET':
        shelter_doc = db.shelters.find_one({'user_id': shelter_id})
        if not shelter_doc:
            user_reg = request.user.doc.get('registration_number', '') or 'AWBI-2026-8941'
            user_type = request.user.doc.get('facility_type', '') or 'Registered Non-Profit (NGO)'
            user_logo = request.user.doc.get('logo_url', '')
            # Create a default profile if not present
            shelter_doc = {
                'user_id': shelter_id,
                'shelter_name': request.user.name,
                'contact_email': request.user.email,
                'phone': request.user.phone,
                'address': request.user.doc.get('address', ''),
                'bio': 'Dedicated to finding loving homes for wonderful pets.',
                'registration_number': user_reg,
                'facility_type': user_type,
                'logo_url': user_logo,
                'verified': request.user.doc.get('verified', False),
                'created_at': datetime.now(timezone.utc),
            }
            db.shelters.insert_one(shelter_doc)
        else:
            if not shelter_doc.get('status'):
                shelter_doc['status'] = request.user.doc.get('status', 'pending')
            if not shelter_doc.get('registration_number'):
                shelter_doc['registration_number'] = request.user.doc.get('registration_number') or 'AWBI-2026-8941'
            if not shelter_doc.get('facility_type'):
                shelter_doc['facility_type'] = request.user.doc.get('facility_type') or 'Registered Non-Profit (NGO)'
            if not shelter_doc.get('logo_url'):
                shelter_doc['logo_url'] = request.user.doc.get('logo_url', '')

        return Response(serialize_doc(shelter_doc), status=status.HTTP_200_OK)

    elif request.method == 'PUT':
        data = request.data
        updates = {
            'shelter_name': data.get('shelter_name', request.user.name).strip(),
            'phone': data.get('phone', request.user.phone).strip(),
            'address': data.get('address', '').strip(),
            'bio': data.get('bio', '').strip(),
            'registration_number': data.get('registration_number', '').strip(),
            'facility_type': data.get('facility_type', 'Registered Non-Profit (NGO)').strip(),
            'logo_url': data.get('logo_url', '').strip(),
            'website': data.get('website', '').strip(),
            'operating_hours': data.get('operating_hours', '9:00 AM - 5:00 PM').strip(),
            'updated_at': datetime.now(timezone.utc)
        }
        db.shelters.update_one({'user_id': shelter_id}, {'$set': updates}, upsert=True)
        updated = db.shelters.find_one({'user_id': shelter_id})
        return Response({'message': 'Shelter profile updated successfully.', 'profile': serialize_doc(updated)})


@api_view(['GET'])
@permission_classes([IsShelter])
def list_found_reports(request):
    """
    Shelter views all open, unclaimed found pet reports in the Community Rescue Feed.
    Once any shelter claims a report, it is no longer open and automatically disappears.
    """
    db = get_db()
    cursor = db.found_pets.find({'status': 'open'}).sort('created_at', -1)
    reports = serialize_docs(cursor)

    return Response({
        'count': len(reports),
        'reports': reports
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsShelter])
def claim_found_report(request, report_id):
    """
    Shelter claims an open found pet report:
    1. Atomically locks and updates report status from 'open' to 'claimed'.
    2. Automatically adds the pet to this shelter's active pet listings (db.pets).
    3. Removes it from the rescue feed for all other shelters.
    """
    db = get_db()
    now = datetime.now(timezone.utc)

    # Determine shelter name
    shelter_doc = db.shelters.find_one({'user_id': str(request.user.id)})
    shelter_name = (
        (shelter_doc.get('shelter_name') if shelter_doc else None) or
        getattr(request.user, 'name', '') or
        'Hope & Paws Animal Sanctuary'
    )

    try:
        oid = ObjectId(report_id)
    except Exception:
        return Response({'error': 'Invalid report ID.'}, status=status.HTTP_400_BAD_REQUEST)

    # Atomic claim: only succeeds if status is still 'open'
    claimed_report = db.found_pets.find_one_and_update(
        {'_id': oid, 'status': 'open'},
        {'$set': {
            'status': 'claimed',
            'claimed_by_shelter_id': str(request.user.id),
            'claimed_by_shelter_name': shelter_name,
            'claimed_at': now,
            'updated_at': now
        }},
        return_document=ReturnDocument.AFTER
    )

    if not claimed_report:
        return Response({
            'error': 'This found pet report has already been claimed by another shelter or is no longer open.'
        }, status=status.HTTP_409_CONFLICT)

    # Create new pet document in db.pets assigned directly to this shelter
    species = claimed_report.get('species') or 'Dog'
    breed = claimed_report.get('breed_guess') or f"Rescue {species} Mix"
    location = claimed_report.get('location_found') or 'Rescue Intake'
    finder = claimed_report.get('finder_name') or 'Community Member'
    phone = claimed_report.get('finder_phone') or ''
    photo = claimed_report.get('image_url') or '/adopter-hero-pets.jpg'

    pet_doc = {
        'shelter_id': str(request.user.id),
        'shelter_name': shelter_name,
        'name': f"Rescued {species}",
        'species': species,
        'breed': breed,
        'age': 1,
        'age_unit': 'years',
        'gender': 'Unknown',
        'size': 'Medium',
        'activity_level': 'Moderate',
        'location': location,
        'description': f"Community rescue reported by {finder} ({phone}). Finder notes: {claimed_report.get('description', 'Intake in progress.')}",
        'health_status': f"Intake Status: {claimed_report.get('urgency', 'safe').capitalize()}",
        'vaccination_status': 'Intake Pending Examination',
        'deworming_status': 'Pending Intake Examination',
        'medical_conditions': 'Initial Rescue Health Check Underway',
        'image_url': photo,
        'photo_url': photo,
        'status': 'available',
        'from_found_report_id': str(claimed_report['_id']),
        'created_at': now,
        'updated_at': now,
    }

    new_pet_res = db.pets.insert_one(pet_doc)
    pet_doc['_id'] = new_pet_res.inserted_id

    # Update report with created pet ID
    db.found_pets.update_one({'_id': oid}, {'$set': {'created_pet_id': str(new_pet_res.inserted_id)}})

    return Response({
        'message': f"Pet successfully claimed! Added to {shelter_name}'s pet listings.",
        'pet': serialize_doc(pet_doc),
        'report': serialize_doc(claimed_report)
    }, status=status.HTTP_200_OK)

