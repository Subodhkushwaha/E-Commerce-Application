package com.app.ecom.Application.Service;

import com.app.ecom.Application.DTO.AddressDTO;
import com.app.ecom.Application.DTO.UserRequest;
import com.app.ecom.Application.DTO.UserResponse;
import com.app.ecom.Application.Modal.Address;
import com.app.ecom.Application.Modal.User;
import com.app.ecom.Application.Repository.UserRepository;
import org.springframework.stereotype.Service;


import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

import com.app.ecom.Application.DTO.LoginRequest;
import com.app.ecom.Application.DTO.LoginResponse;
@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public List<UserResponse> fetchAllUser(){
        return userRepository.findAll().stream()
                .map(this::mapToUserResponse)
                .collect(Collectors.toList());
    }

    public LoginResponse loginUser(LoginRequest loginRequest) {
        if (loginRequest == null || loginRequest.getEmail() == null || loginRequest.getPassword() == null) {
            return new LoginResponse(false, "Email and password are required", null);
        }
        List<User> users = userRepository.findAllByEmail(loginRequest.getEmail());
        if (users.isEmpty()) {
            return new LoginResponse(false, "User not found with this email", null);
        }
        User user = null;
        for (User u : users) {
            if (u.getPassword() != null && loginRequest.getPassword().equals(u.getPassword())) {
                user = u;
                break;
            }
        }
        if (user == null) {
            user = users.get(0);
            if (!loginRequest.getPassword().equals(user.getPassword())) {
                return new LoginResponse(false, "Invalid credentials", null);
            }
        }
        return new LoginResponse(true, "Login successful", mapToUserResponse(user), null);
    }

    public void addUser(UserRequest userRequest){
        User user = new User();
        updateUserFromRequest(user,userRequest);
        userRepository.save(user);
    }


    public Optional<UserResponse> fetchUser(Long id) {
        return userRepository.findById(id)
                .map(this::mapToUserResponse);
    }

    public boolean updateUser(Long id, UserRequest updateUserRequest){
        return userRepository.findById(id)
                .map(existingUser -> {
                    updateUserFromRequest(existingUser,updateUserRequest);
                    userRepository.save(existingUser);
                    return true;
                }).orElse(false);
    }



    private UserResponse mapToUserResponse(User user){
        UserResponse response = new UserResponse();
        response.setId(String.valueOf(user.getId()));
        response.setFirstName(user.getFirstName());
        response.setLastName(user.getLastName());
        response.setNumber(user.getPhone());
        response.setEmail(user.getEmail());
        response.setRole(user.getRole());

        if(user.getAddress() != null){
            AddressDTO addressDTO = new AddressDTO();
            addressDTO.setStreet(user.getAddress().getStreet());
            addressDTO.setCity(user.getAddress().getCity());
            addressDTO.setCountry(user.getAddress().getCountry());
            addressDTO.setState(user.getAddress().getState());
            addressDTO.setZipcode(user.getAddress().getZipcode());
            response.setAddress(addressDTO);
        }
        return response;
    }

    private void updateUserFromRequest(User user, UserRequest userRequest) {
        if (userRequest == null) {
            return;
        }
        user.setFirstName(userRequest.getFirstName());
        user.setLastName(userRequest.getLastName());
        user.setEmail(userRequest.getEmail());
        if (userRequest.getPassword() != null && !userRequest.getPassword().trim().isEmpty()) {
            user.setPassword(userRequest.getPassword());
        }
        user.setPhone(userRequest.getPhone());

        if (userRequest.getAddress() != null) {
            Address address = (user.getAddress() != null) ? user.getAddress() : new Address();
            address.setStreet(userRequest.getAddress().getStreet());
            address.setCity(userRequest.getAddress().getCity());
            address.setState(userRequest.getAddress().getState());
            address.setZipcode(userRequest.getAddress().getZipcode());
            address.setCountry(userRequest.getAddress().getCountry());
            user.setAddress(address);
        }

    }



}
